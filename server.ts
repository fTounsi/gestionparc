import 'dotenv/config';
import crypto from 'node:crypto';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import cors from 'cors';
import {
  assertProductionAuthConfig,
  AuthenticatedRequest,
  canAccessVehicle,
  extractBearerToken,
  getAuthStatus,
  hashSecret,
  requireAuth,
  requireRoles,
  signAuthToken,
  timingSafeEqualString,
  verifyAuthToken,
  verifySecret,
  verifyUserLogin,
} from './server/auth';
import { fleetDb, sanitizeUser, StoredUser } from './server/db';
import { fleetQueues } from './server/queues';
import { realtimeHub } from './server/realtime';
import { processTelemetryPacket } from './server/telemetryEngine';
import {
  getTraccarHealth,
  sendTraccarEngineCommand,
  syncDeviceWithTraccar,
} from './server/traccarClient';
import {
  computeDriverLeaderboard,
  getDefaultDivisionForDepartment,
  getDriverAssignedVehicleIds,
} from './src/utils/fleetOrganization';
import {
  AlertNotification,
  AlertRulesConfig,
  Driver,
  DriverAward,
  FuelIncidentRecord,
  FuelRefillRecord,
  GeofenceZone,
  Tracker,
  Vehicle,
} from './src/types/fleet';

async function bootstrapServer() {
  assertProductionAuthConfig();
  await fleetDb.init();
  fleetQueues.init();

  const app = express();
  app.set('trust proxy', 1);

  const allowedOrigins = (process.env.CORS_ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) {
          callback(null, true);
          return;
        }
        if (
          allowedOrigins.length === 0 ||
          allowedOrigins.includes(origin) ||
          origin.startsWith('http://localhost:') ||
          origin.startsWith('https://localhost:')
        ) {
          callback(null, true);
          return;
        }
        callback(new Error('CORS origin denied'));
      },
      credentials: false,
    })
  );

  app.use(express.json({ limit: '2mb' }));

  // Public health endpoint (non-sensitive operational diagnostics)
  app.get('/api/health', async (_req, res) => {
    const [traccar, queue] = await Promise.all([
      getTraccarHealth(),
      fleetQueues.getHealth(),
    ]);
    res.json({
      ok: true,
      storageMode: fleetDb.getStorageMode(),
      traccar,
      queue,
      realtime: {
        pubSubEnabled: realtimeHub.isPubSubEnabled(),
      },
      timestamp: new Date().toISOString(),
    });
  });

  // ---------------------------------------------------------------------------
  // Authentication & First-Run Admin Claim Endpoints
  // ---------------------------------------------------------------------------
  app.get('/api/auth/status', (_req, res) => {
    const status = getAuthStatus();
    res.json({
      initialized: status.initialized,
      hasEnvPasscode: status.hasEnvPasscode,
      // Only expose profile hints for sign-in selector (never password hashes)
      profiles: status.users.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        department: u.department,
      })),
    });
  });

  app.post('/api/auth/bootstrap', async (req, res) => {
    const status = getAuthStatus();
    if (status.initialized) {
      res.status(409).json({ error: 'Admin account is already initialized' });
      return;
    }

    const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim() : 'k.bennani@flottemaestro.ma';

    if (password.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters' });
      return;
    }

    const adminUser =
      fleetDb.findUserByEmail(email) ||
      fleetDb.getUsers().find((u) => u.role === 'admin');
    if (!adminUser) {
      res.status(404).json({ error: 'Admin profile not found' });
      return;
    }

    const hashed = await hashSecret(password);
    await fleetDb.setUserPasswordHash(adminUser.id, hashed);

    // Seed matching initial password hash for demo manager/viewer only if they have none yet
    for (const u of fleetDb.getUsers()) {
      if (u.id !== adminUser.id && !u.passwordHash) {
        await fleetDb.setUserPasswordHash(u.id, hashed);
      }
    }

    const safeUser = sanitizeUser(adminUser);
    const token = signAuthToken(safeUser);
    await fleetDb.appendAuditLog({
      actorUserId: safeUser.id,
      actorEmail: safeUser.email,
      actorRole: safeUser.role,
      action: 'AUTH_BOOTSTRAP_CLAIM',
      resourceType: 'user',
      resourceId: safeUser.id,
      metadata: { storageMode: fleetDb.getStorageMode() },
    });

    res.json({ token, user: safeUser });
  });

  app.post('/api/auth/login', async (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required' });
      return;
    }

    const matched = await verifyUserLogin(email, password);
    if (!matched) {
      await fleetDb.appendAuditLog({
        actorEmail: email,
        action: 'AUTH_LOGIN_FAILED',
        resourceType: 'session',
        metadata: {},
      });
      res.status(401).json({ error: 'Invalid credentials' });
      return;
    }

    const safeUser = sanitizeUser(matched);
    const token = signAuthToken(safeUser);
    await fleetDb.appendAuditLog({
      actorUserId: safeUser.id,
      actorEmail: safeUser.email,
      actorRole: safeUser.role,
      action: 'AUTH_LOGIN_SUCCESS',
      resourceType: 'session',
      metadata: {},
    });

    res.json({ token, user: safeUser });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ user: req.authUser });
  });

  // Short-lived single-use ticket for authenticating WebSocket connections without exposing JWTs in URLs
  app.post('/api/auth/ws-ticket', requireAuth, async (req: AuthenticatedRequest, res) => {
    const issued = await realtimeHub.issueWsTicket(req.authUser!.id);
    res.json(issued);
  });

  app.post('/api/auth/switch-role', requireAuth, requireRoles('admin'), async (req: AuthenticatedRequest, res) => {
    const targetUserId = typeof req.body?.userId === 'string' ? req.body.userId : '';
    const target = fleetDb.findUserById(targetUserId);
    if (!target) {
      res.status(404).json({ error: 'Target user not found' });
      return;
    }

    const safeTarget = sanitizeUser(target);
    const token = signAuthToken(safeTarget);
    await fleetDb.appendAuditLog({
      actorUserId: req.authUser!.id,
      actorEmail: req.authUser!.email,
      actorRole: req.authUser!.role,
      action: 'AUTH_ROLE_PREVIEW_SWITCH',
      resourceType: 'user',
      resourceId: safeTarget.id,
      metadata: { targetRole: safeTarget.role },
    });

    res.json({ token, user: safeTarget });
  });

  // ---------------------------------------------------------------------------
  // Fleet State & Reset
  // ---------------------------------------------------------------------------
  app.get('/api/fleet/state', requireAuth, async (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const traccar = await getTraccarHealth();
    res.json({
      user,
      users: user.role === 'admin' ? fleetDb.getPublicUsers() : [user],
      vehicles: fleetDb.getVehiclesForUser(user),
      trackers: user.role === 'admin' ? fleetDb.getTrackers() : [],
      geofences: fleetDb.getGeofences(),
      alerts: fleetDb.getAlertsForUser(user),
      alertRules: fleetDb.getAlertRules(),
      fuelRefills: fleetDb.getFuelRefills(),
      fuelIncidents: fleetDb.getFuelIncidents(),
      drivers: fleetDb.getDrivers(),
      driverAwards: fleetDb.getDriverAwards(),
      etaLinks: fleetDb.getEtaLinks().map(({ pinHash, ...rest }) => ({
        ...rest,
        pinRequired: Boolean(pinHash),
      })),
      traccar,
      storageMode: fleetDb.getStorageMode(),
    });
  });

  app.post('/api/fleet/reset', requireAuth, requireRoles('admin'), async (req: AuthenticatedRequest, res) => {
    const state = await fleetDb.resetDemoData();
    await fleetDb.appendAuditLog({
      actorUserId: req.authUser!.id,
      actorEmail: req.authUser!.email,
      actorRole: req.authUser!.role,
      action: 'FLEET_RESET_DEMO',
      resourceType: 'system',
      metadata: {},
    });
    realtimeHub.broadcastAll({
      type: 'fleet:snapshot',
      payload: {
        vehicles: state.vehicles,
        alerts: state.alerts,
        drivers: state.drivers,
        driverAwards: state.driverAwards,
      },
    });
    res.json({ ok: true });
  });

  // ---------------------------------------------------------------------------
  // Vehicles & Remote Immobilizer Commands
  // ---------------------------------------------------------------------------
  app.post('/api/vehicles', requireAuth, requireRoles('admin', 'manager'), async (req: AuthenticatedRequest, res) => {
    const body = req.body as Partial<Vehicle>;
    const dept = body.department || 'Direction Flotte Poids Lourds';
    const newVehId = body.id || `veh-${Date.now()}`;
    const newVehicle: Vehicle = {
      id: newVehId,
      plate: body.plate || '00000 | أ | 1',
      plateCode: body.plateCode || '99999-A-1',
      brand: body.brand || 'Volvo',
      model: body.model || 'FH16',
      year: Number(body.year) || 2024,
      type: body.type || 'truck',
      department: dept,
      division: body.division || getDefaultDivisionForDepartment(dept),
      fleetGroup: 'Flotte Entreprise',
      status: body.status || 'active',
      assignedManagerId: req.authUser!.id,
      assignedViewerIds: body.assignedViewerIds || [],
      assignedDriver: body.assignedDriver,
      fuelLevelPct: body.fuelLevelPct ?? 85,
      speedKmH: body.speedKmH ?? 60,
      latitude: body.latitude ?? 33.5731,
      longitude: body.longitude ?? -7.5898,
      headingDeg: body.headingDeg ?? 45,
      lastUpdate: "À l'instant",
      odometerKm: body.odometerKm ?? 95000,
      todayDistanceKm: body.todayDistanceKm ?? 0,
      ignition: body.ignition ?? true,
      batteryLevelPct: body.batteryLevelPct ?? 98,
      batteryVoltage: body.batteryVoltage ?? 24.2,
      currentLocationName: body.currentLocationName || 'Casablanca Port Terminal',
      immobilizerActive: Boolean(body.immobilizerActive),
      ecoScore: body.ecoScore ?? 92,
      trackerId: body.trackerId,
    };

    await fleetDb.saveVehicle(newVehicle, true);
    if (newVehicle.trackerId) {
      await fleetDb.bindTracker(newVehicle.trackerId, newVehicle.id);
    }

    await fleetDb.appendAuditLog({
      actorUserId: req.authUser!.id,
      actorEmail: req.authUser!.email,
      actorRole: req.authUser!.role,
      action: 'VEHICLE_CREATED',
      resourceType: 'vehicle',
      resourceId: newVehicle.id,
      metadata: { plate: newVehicle.plateCode },
    });

    realtimeHub.broadcastVehicleUpdate(newVehicle);
    res.status(201).json({ vehicle: newVehicle });
  });

  app.put('/api/vehicles/:id', requireAuth, requireRoles('admin', 'manager'), async (req: AuthenticatedRequest, res) => {
    const vehicleId = String(req.params.id);
    if (!canAccessVehicle(req.authUser!, vehicleId)) {
      res.status(403).json({ error: 'Vehicle outside your authorized perimeter' });
      return;
    }

    const existing = fleetDb.getAllVehicles().find((v) => v.id === vehicleId);
    if (!existing) {
      res.status(404).json({ error: 'Vehicle not found' });
      return;
    }

    const updated: Vehicle = {
      ...existing,
      ...(req.body as Partial<Vehicle>),
      id: vehicleId,
    };
    await fleetDb.saveVehicle(updated, false);

    if (existing.trackerId !== updated.trackerId) {
      if (updated.trackerId) {
        await fleetDb.bindTracker(updated.trackerId, updated.id);
      } else {
        await fleetDb.unbindTracker(updated.id, true);
      }
    }

    realtimeHub.broadcastVehicleUpdate(updated);
    res.json({ vehicle: updated });
  });

  app.delete('/api/vehicles/:id', requireAuth, requireRoles('admin'), async (req: AuthenticatedRequest, res) => {
    const vehicleId = String(req.params.id);
    await fleetDb.deleteVehicle(vehicleId);
    await fleetDb.appendAuditLog({
      actorUserId: req.authUser!.id,
      actorEmail: req.authUser!.email,
      actorRole: req.authUser!.role,
      action: 'VEHICLE_DELETED',
      resourceType: 'vehicle',
      resourceId: vehicleId,
      metadata: {},
    });
    realtimeHub.broadcastAll({ type: 'vehicle:deleted', payload: { vehicleId } });
    res.json({ ok: true });
  });

  app.post('/api/vehicles/:id/immobilizer', requireAuth, requireRoles('admin', 'manager'), async (req: AuthenticatedRequest, res) => {
    const vehicleId = String(req.params.id);
    if (!canAccessVehicle(req.authUser!, vehicleId)) {
      res.status(403).json({ error: 'Vehicle outside your authorized perimeter' });
      return;
    }

    const existing = fleetDb.getAllVehicles().find((v) => v.id === vehicleId);
    if (!existing) {
      res.status(404).json({ error: 'Vehicle not found' });
      return;
    }

    const willBeCut =
      typeof req.body?.active === 'boolean' ? req.body.active : !existing.immobilizerActive;

    // Forward real command to Traccar via BullMQ retry queue when Redis is ready, otherwise inline
    let traccarDispatch: { sent: boolean; queued?: boolean; jobId?: string; detail?: string } = {
      sent: false,
    };
    if (existing.trackerId) {
      const numericDeviceId = Number(existing.trackerId.replace(/\D/g, ''));
      if (Number.isFinite(numericDeviceId) && numericDeviceId > 0) {
        const commandType = willBeCut ? 'engineStop' : 'engineResume';
        const queued = await fleetQueues.enqueueTraccarCommand({
          vehicleId: existing.id,
          traccarDeviceId: numericDeviceId,
          commandType,
          actorUserId: req.authUser!.id,
          actorEmail: req.authUser!.email,
          actorRole: req.authUser!.role,
        });
        if (queued.queued) {
          traccarDispatch = { sent: false, queued: true, jobId: queued.jobId };
        } else {
          traccarDispatch = await sendTraccarEngineCommand(numericDeviceId, commandType);
        }
      }
    }

    const updated: Vehicle = {
      ...existing,
      immobilizerActive: willBeCut,
      status: willBeCut ? 'stopped' : existing.status,
      speedKmH: willBeCut ? 0 : existing.speedKmH,
      ignition: !willBeCut,
      lastUpdate: "À l'instant",
    };

    await fleetDb.saveVehicle(updated, false);
    realtimeHub.broadcastVehicleUpdate(updated);

    let alert: AlertNotification | undefined;
    if (willBeCut) {
      alert = {
        id: `alt-cut-${Date.now()}`,
        type: 'power_cut',
        severity: 'critical',
        vehicleId: updated.id,
        vehiclePlate: updated.plate,
        title: `COUPURE MOTEUR EXÉCUTÉE : Relais Activé (${updated.plate})`,
        titleAr: `تم تفعيل قاطع المحرك عن بعد: ${updated.plate}`,
        message: 'Commande de télé-coupure relais transmise au boîtier télématique. Moteur immobilisé.',
        messageAr: 'تم إرسال أمر التوقيف الإجباري للمحرك عبر المرحل بنجاح إلى جهاز التتبع.',
        timestamp: "À l'instant",
        latitude: updated.latitude,
        longitude: updated.longitude,
        acknowledged: false,
      };
      await fleetDb.addAlert(alert);
      realtimeHub.broadcastAlert(alert);
    }

    await fleetDb.appendAuditLog({
      actorUserId: req.authUser!.id,
      actorEmail: req.authUser!.email,
      actorRole: req.authUser!.role,
      action: willBeCut ? 'ENGINE_IMMOBILIZER_STOP' : 'ENGINE_IMMOBILIZER_RESUME',
      resourceType: 'vehicle',
      resourceId: updated.id,
      metadata: { plate: updated.plateCode, traccarDispatch },
    });

    res.json({ vehicle: updated, alert, traccarDispatch });
  });

  // ---------------------------------------------------------------------------
  // Trackers & Traccar Sync
  // ---------------------------------------------------------------------------
  app.post('/api/trackers', requireAuth, requireRoles('admin'), async (req: AuthenticatedRequest, res) => {
    const body = req.body as Omit<Tracker, 'id'>;
    const tracker: Tracker = {
      ...body,
      id: `tr-${Date.now()}`,
    };
    await fleetDb.saveTracker(tracker, true);
    if (tracker.vehicleId) {
      await fleetDb.bindTracker(tracker.id, tracker.vehicleId);
    }
    const traccarDevice = await syncDeviceWithTraccar({
      name: tracker.model,
      uniqueId: tracker.imei,
    });
    const payload = { trackers: fleetDb.getTrackers(), vehicles: fleetDb.getAllVehicles() };
    realtimeHub.broadcastAll({ type: 'tracker:synced', payload });
    res.status(201).json({ tracker, traccarDevice, ...payload });
  });

  app.put('/api/trackers/:id', requireAuth, requireRoles('admin'), async (req, res) => {
    const id = String(req.params.id);
    const existing = fleetDb.getTrackers().find((t) => t.id === id);
    if (!existing) {
      res.status(404).json({ error: 'Tracker not found' });
      return;
    }
    const updated: Tracker = { ...existing, ...(req.body as Partial<Tracker>), id };
    await fleetDb.saveTracker(updated, false);
    if (existing.vehicleId !== updated.vehicleId) {
      if (updated.vehicleId) await fleetDb.bindTracker(updated.id, updated.vehicleId);
      else await fleetDb.unbindTracker(updated.id, false);
    }
    const payload = { trackers: fleetDb.getTrackers(), vehicles: fleetDb.getAllVehicles() };
    realtimeHub.broadcastAll({ type: 'tracker:synced', payload });
    res.json({ tracker: updated, ...payload });
  });

  app.delete('/api/trackers/:id', requireAuth, requireRoles('admin'), async (req, res) => {
    const id = String(req.params.id);
    await fleetDb.deleteTracker(id);
    const payload = { trackers: fleetDb.getTrackers(), vehicles: fleetDb.getAllVehicles() };
    realtimeHub.broadcastAll({ type: 'tracker:synced', payload });
    res.json({ ok: true, ...payload });
  });

  app.post('/api/trackers/:id/bind', requireAuth, requireRoles('admin'), async (req, res) => {
    const trackerId = String(req.params.id);
    const vehicleId = String(req.body?.vehicleId || '');
    if (!vehicleId) {
      res.status(400).json({ error: 'vehicleId is required' });
      return;
    }
    const payload = await fleetDb.bindTracker(trackerId, vehicleId);
    realtimeHub.broadcastAll({ type: 'tracker:synced', payload });
    res.json(payload);
  });

  app.post('/api/trackers/unbind', requireAuth, requireRoles('admin'), async (req, res) => {
    const targetId = String(req.body?.targetId || '');
    const isVehicleId = Boolean(req.body?.isVehicleId);
    if (!targetId) {
      res.status(400).json({ error: 'targetId is required' });
      return;
    }
    const payload = await fleetDb.unbindTracker(targetId, isVehicleId);
    realtimeHub.broadcastAll({ type: 'tracker:synced', payload });
    res.json(payload);
  });

  // ---------------------------------------------------------------------------
  // Drivers, Multi-Vehicle Affectations & Chauffeur du Mois Awards
  // ---------------------------------------------------------------------------
  app.post('/api/drivers', requireAuth, requireRoles('admin', 'manager'), async (req, res) => {
    const driver = await fleetDb.saveDriver(req.body as Driver, true);
    realtimeHub.broadcastAll({ type: 'driver:updated', payload: { drivers: fleetDb.getDrivers() } });
    res.status(201).json({ driver, drivers: fleetDb.getDrivers() });
  });

  app.put('/api/drivers/:id', requireAuth, requireRoles('admin', 'manager'), async (req, res) => {
    const id = String(req.params.id);
    const existing = fleetDb.getDrivers().find((d) => d.id === id);
    if (!existing) {
      res.status(404).json({ error: 'Driver not found' });
      return;
    }
    const driver = await fleetDb.saveDriver({ ...existing, ...(req.body as Partial<Driver>), id }, false);
    realtimeHub.broadcastAll({ type: 'driver:updated', payload: { drivers: fleetDb.getDrivers() } });
    res.json({ driver, drivers: fleetDb.getDrivers() });
  });

  app.put('/api/drivers/:id/vehicles', requireAuth, requireRoles('admin', 'manager'), async (req: AuthenticatedRequest, res) => {
    const driverId = String(req.params.id);
    const vehicleIds = Array.isArray(req.body?.vehicleIds)
      ? req.body.vehicleIds.map(String)
      : [];
    const activeVehicleId =
      typeof req.body?.activeVehicleId === 'string' ? req.body.activeVehicleId : undefined;

    const synced = await fleetDb.assignDriverVehicles(driverId, vehicleIds, activeVehicleId);
    await fleetDb.appendAuditLog({
      actorUserId: req.authUser!.id,
      actorEmail: req.authUser!.email,
      actorRole: req.authUser!.role,
      action: 'DRIVER_MULTI_VEHICLE_ASSIGNED',
      resourceType: 'driver',
      resourceId: driverId,
      metadata: { vehicleIds, activeVehicleId },
    });

    realtimeHub.broadcastAll({
      type: 'driver:updated',
      payload: { drivers: synced.drivers, vehicles: synced.vehicles },
    });
    res.json(synced);
  });

  app.get('/api/leaderboard', requireAuth, (_req, res) => {
    const entries = computeDriverLeaderboard(
      fleetDb.getDrivers(),
      fleetDb.getAllVehicles(),
      fleetDb.getAlertsForUser({
        id: 'system',
        name: 'System',
        email: '',
        role: 'admin',
        department: '',
        assignedVehicleIds: [],
      })
    );
    res.json({ leaderboard: entries, awards: fleetDb.getDriverAwards() });
  });

  app.post('/api/awards', requireAuth, requireRoles('admin', 'manager'), async (req: AuthenticatedRequest, res) => {
    const award = req.body as DriverAward;
    if (!award?.driverId || !award?.monthKey) {
      res.status(400).json({ error: 'Invalid award payload' });
      return;
    }
    const driverAwards = await fleetDb.saveAward({
      ...award,
      awardedBy: req.authUser!.name,
    });
    await fleetDb.appendAuditLog({
      actorUserId: req.authUser!.id,
      actorEmail: req.authUser!.email,
      actorRole: req.authUser!.role,
      action: 'CHAUFFEUR_DU_MOIS_AWARDED',
      resourceType: 'driver_award',
      resourceId: award.driverId,
      metadata: { monthKey: award.monthKey, driverName: award.driverName },
    });
    realtimeHub.broadcastAll({ type: 'award:updated', payload: { driverAwards } });
    res.status(201).json({ driverAwards });
  });

  // ---------------------------------------------------------------------------
  // Geofences & Alerts
  // ---------------------------------------------------------------------------
  app.post('/api/geofences', requireAuth, requireRoles('admin', 'manager'), async (req, res) => {
    const zone = req.body as GeofenceZone;
    await fleetDb.saveGeofence(zone, true);
    realtimeHub.broadcastAll({ type: 'geofence:synced', payload: { geofences: fleetDb.getGeofences() } });
    res.status(201).json({ geofence: zone, geofences: fleetDb.getGeofences() });
  });

  app.put('/api/geofences/:id', requireAuth, requireRoles('admin', 'manager'), async (req, res) => {
    const id = String(req.params.id);
    const updated = { ...(req.body as GeofenceZone), id };
    await fleetDb.saveGeofence(updated, false);
    realtimeHub.broadcastAll({ type: 'geofence:synced', payload: { geofences: fleetDb.getGeofences() } });
    res.json({ geofence: updated, geofences: fleetDb.getGeofences() });
  });

  app.delete('/api/geofences/:id', requireAuth, requireRoles('admin', 'manager'), async (req, res) => {
    const id = String(req.params.id);
    await fleetDb.deleteGeofence(id);
    realtimeHub.broadcastAll({ type: 'geofence:synced', payload: { geofences: fleetDb.getGeofences() } });
    res.json({ ok: true, geofences: fleetDb.getGeofences() });
  });

  app.post('/api/alerts', requireAuth, requireRoles('admin', 'manager'), async (req: AuthenticatedRequest, res) => {
    const alert = req.body as AlertNotification;
    if (!canAccessVehicle(req.authUser!, alert.vehicleId)) {
      res.status(403).json({ error: 'Vehicle outside your authorized perimeter' });
      return;
    }
    const saved = await fleetDb.addAlert(alert);
    realtimeHub.broadcastAlert(saved);
    res.status(201).json({ alert: saved });
  });

  app.post('/api/alerts/:id/acknowledge', requireAuth, async (req: AuthenticatedRequest, res) => {
    const id = String(req.params.id);
    const target = fleetDb.getAlertsForUser(req.authUser!).find((a) => a.id === id);
    if (!target) {
      res.status(404).json({ error: 'Alert not found or unauthorized' });
      return;
    }
    const updated = await fleetDb.acknowledgeAlert(id, req.authUser!.id);
    if (updated) {
      realtimeHub.broadcastAlert(updated, true);
    }
    res.json({ alert: updated });
  });

  // ---------------------------------------------------------------------------
  // Users, Reports Summary, Audit Logs & CNDP Retention
  // ---------------------------------------------------------------------------
  app.post('/api/users', requireAuth, requireRoles('admin'), async (req: AuthenticatedRequest, res) => {
    const { name, email, role, department, assignedVehicleIds, phone, password } = req.body as {
      name?: string;
      email?: string;
      role?: StoredUser['role'];
      department?: string;
      assignedVehicleIds?: string[];
      phone?: string;
      password?: string;
    };

    if (!name || !email || !role || !department) {
      res.status(400).json({ error: 'Missing required user fields' });
      return;
    }
    if (fleetDb.findUserByEmail(email)) {
      res.status(409).json({ error: 'Email already registered' });
      return;
    }

    const passwordHash =
      password && password.trim().length >= 6 ? await hashSecret(password.trim()) : undefined;

    const created = await fleetDb.addUser({
      id: `user-${Date.now()}`,
      name: name.trim(),
      email: email.trim(),
      role,
      department: department.trim(),
      assignedVehicleIds: Array.isArray(assignedVehicleIds) ? assignedVehicleIds : [],
      phone,
      passwordHash,
    });

    await fleetDb.appendAuditLog({
      actorUserId: req.authUser!.id,
      actorEmail: req.authUser!.email,
      actorRole: req.authUser!.role,
      action: 'USER_CREATED',
      resourceType: 'user',
      resourceId: created.id,
      metadata: { role: created.role, department: created.department },
    });

    res.status(201).json({ user: created });
  });

  app.get('/api/reports/summary', requireAuth, (req: AuthenticatedRequest, res) => {
    const department = typeof req.query.department === 'string' ? req.query.department : 'all';
    const division = typeof req.query.division === 'string' ? req.query.division : 'all';
    const driverId = typeof req.query.driverId === 'string' ? req.query.driverId : 'all';

    let vehicles = fleetDb.getVehiclesForUser(req.authUser!);
    const drivers = fleetDb.getDrivers();

    if (department !== 'all') {
      vehicles = vehicles.filter((v) => v.department === department);
    }
    if (division !== 'all') {
      vehicles = vehicles.filter(
        (v) => (v.division || getDefaultDivisionForDepartment(v.department)) === division
      );
    }
    if (driverId !== 'all') {
      const targetDriver = drivers.find((d) => d.id === driverId);
      const assignedIds = targetDriver ? new Set(getDriverAssignedVehicleIds(targetDriver)) : new Set<string>();
      vehicles = vehicles.filter((v) => assignedIds.has(v.id));
    }

    const totalDistanceKm = vehicles.reduce((acc, v) => acc + v.todayDistanceKm, 0);
    const avgEcoScore =
      vehicles.length > 0
        ? Math.round(vehicles.reduce((acc, v) => acc + (v.ecoScore || 90), 0) / vehicles.length)
        : 0;

    res.json({
      count: vehicles.length,
      totalDistanceKm,
      avgEcoScore,
      vehicles,
    });
  });

  app.put('/api/alert-rules', requireAuth, requireRoles('admin'), async (req: AuthenticatedRequest, res) => {
    const body = req.body as Partial<AlertRulesConfig>;
    const saved = await fleetDb.saveAlertRules(
      {
        speedThreshold: Number(body.speedThreshold) || 100,
        serviceHourStart: typeof body.serviceHourStart === 'string' ? body.serviceHourStart : '07:30',
        serviceHourEnd: typeof body.serviceHourEnd === 'string' ? body.serviceHourEnd : '18:30',
        idleStopLimitMin: Number(body.idleStopLimitMin) || 30,
      },
      req.authUser!.id
    );
    await fleetDb.appendAuditLog({
      actorUserId: req.authUser!.id,
      actorEmail: req.authUser!.email,
      actorRole: req.authUser!.role,
      action: 'ALERT_RULES_UPDATED',
      resourceType: 'alert_rules',
      resourceId: 'default',
      metadata: { ...saved },
    });
    res.json({ alertRules: saved });
  });

  app.post('/api/fuel/refills', requireAuth, requireRoles('admin', 'manager'), async (req: AuthenticatedRequest, res) => {
    const body = req.body as Partial<FuelRefillRecord>;
    if (!body.vehicleId || !body.vehiclePlate || body.litersAdded == null) {
      res.status(400).json({ error: 'Missing required fuel refill fields' });
      return;
    }
    const litersAdded = Number(body.litersAdded);
    const unitPriceMad = Number(body.unitPriceMad) || 13.85;
    const record: FuelRefillRecord = {
      id: body.id || `ref-${Date.now()}`,
      vehicleId: body.vehicleId,
      vehiclePlate: body.vehiclePlate,
      driverName: body.driverName || 'Chauffeur',
      stationName: body.stationName || 'Station Partenaire',
      litersAdded,
      unitPriceMad,
      totalCostMad: Math.round(litersAdded * unitPriceMad * 10) / 10,
      date: body.date || new Date().toLocaleDateString('fr-FR'),
      receiptNumber: body.receiptNumber || `BON-${Date.now().toString().slice(-5)}`,
      fuelType: body.fuelType || 'Gasoil 10ppm',
    };
    const saved = await fleetDb.addFuelRefill(record);
    res.status(201).json({ refill: saved, fuelRefills: fleetDb.getFuelRefills() });
  });

  app.post('/api/fuel/incidents', requireAuth, requireRoles('admin', 'manager'), async (req: AuthenticatedRequest, res) => {
    const body = req.body as Partial<FuelIncidentRecord>;
    if (!body.vehiclePlate || body.dropLiters == null) {
      res.status(400).json({ error: 'Missing required fuel incident fields' });
      return;
    }
    const record: FuelIncidentRecord = {
      id: body.id || `inc-${Date.now()}`,
      vehiclePlate: body.vehiclePlate,
      driverName: body.driverName || 'Chauffeur Non Assigné',
      dropLiters: Number(body.dropLiters),
      time: body.time || "À l'instant",
      location: body.location || 'Casablanca',
      status: body.status === 'flagged' || body.status === 'investigated' ? body.status : 'critical',
    };
    const saved = await fleetDb.addFuelIncident(record);
    res.status(201).json({ incident: saved, fuelIncidents: fleetDb.getFuelIncidents() });
  });

  app.post('/api/fuel/incidents/:id/resolve', requireAuth, requireRoles('admin', 'manager'), async (req: AuthenticatedRequest, res) => {
    const incidentId = String(req.params.id);
    const updated = await fleetDb.resolveFuelIncident(incidentId);
    if (!updated) {
      res.status(404).json({ error: 'Fuel incident not found' });
      return;
    }
    res.json({ incident: updated, fuelIncidents: fleetDb.getFuelIncidents() });
  });

  app.get('/api/audit-logs', requireAuth, requireRoles('admin'), (_req, res) => {
    res.json({ logs: fleetDb.getAuditLogs() });
  });

  app.post('/api/cndp/purge', requireAuth, requireRoles('admin'), async (req: AuthenticatedRequest, res) => {
    const purgedCount = await fleetDb.purgeExpiredTelemetryCNDP();
    await fleetDb.appendAuditLog({
      actorUserId: req.authUser!.id,
      actorEmail: req.authUser!.email,
      actorRole: req.authUser!.role,
      action: 'CNDP_RETENTION_PURGE',
      resourceType: 'telemetry_points',
      metadata: { purgedCount },
    });
    res.json({ purgedCount });
  });

  // ---------------------------------------------------------------------------
  // Live ETA Public Token Verification & Management
  // ---------------------------------------------------------------------------
  app.post('/api/eta', requireAuth, requireRoles('admin', 'manager'), async (req: AuthenticatedRequest, res) => {
    const { vehicleId, customerName, destinationAddress, orderReference, etaMinutes, expiresInHours, pin } =
      req.body as {
        vehicleId?: string;
        customerName?: string;
        destinationAddress?: string;
        orderReference?: string;
        etaMinutes?: number;
        expiresInHours?: number;
        pin?: string;
      };

    if (!vehicleId || !customerName || !destinationAddress) {
      res.status(400).json({ error: 'Missing required ETA link parameters' });
      return;
    }

    const token = `live_tk_${crypto.randomBytes(12).toString('hex')}`;
    const pinHash = pin && pin.trim() ? await hashSecret(pin.trim()) : undefined;
    const link = await fleetDb.createEtaLink({
      id: `eta-${Date.now()}`,
      token,
      vehicleId,
      customerName: customerName.trim(),
      destinationAddress: destinationAddress.trim(),
      orderReference: (orderReference || `CMD-${Date.now()}`).trim(),
      etaMinutes: Number(etaMinutes) || 35,
      expiresAt: new Date(Date.now() + (Number(expiresInHours) || 6) * 3600 * 1000).toISOString(),
      pinHash,
      status: 'active',
      viewsCount: 0,
      createdBy: req.authUser!.id,
      createdAt: new Date().toISOString(),
    });

    const { pinHash: _ignored, ...safeLink } = link;
    res.status(201).json({ link: { ...safeLink, pinRequired: Boolean(pinHash) } });
  });

  app.get('/api/eta/public/:token', async (req, res) => {
    const token = String(req.params.token);
    const link = await fleetDb.findEtaByToken(token);
    if (!link || link.status !== 'active' || new Date(link.expiresAt).getTime() < Date.now()) {
      res.status(404).json({ error: 'Tracking link expired or invalid' });
      return;
    }

    if (link.pinHash) {
      res.json({
        pinRequired: true,
        orderReference: link.orderReference,
        customerName: link.customerName,
      });
      return;
    }

    await fleetDb.incrementEtaView(token);
    const vehicle = fleetDb.getAllVehicles().find((v) => v.id === link.vehicleId);
    res.json({
      pinRequired: false,
      orderReference: link.orderReference,
      customerName: link.customerName,
      destinationAddress: link.destinationAddress,
      etaMinutes: link.etaMinutes,
      vehicle: vehicle
        ? {
            plateCode: vehicle.plateCode,
            latitude: vehicle.latitude,
            longitude: vehicle.longitude,
            speedKmH: vehicle.speedKmH,
            currentLocationName: vehicle.currentLocationName,
          }
        : null,
    });
  });

  app.post('/api/eta/public/:token/verify', async (req, res) => {
    const token = String(req.params.token);
    const pin = typeof req.body?.pin === 'string' ? req.body.pin.trim() : '';
    const link = await fleetDb.findEtaByToken(token);
    if (!link || link.status !== 'active' || new Date(link.expiresAt).getTime() < Date.now()) {
      res.status(404).json({ error: 'Tracking link expired or invalid' });
      return;
    }
    if (link.pinHash) {
      const ok = await verifySecret(pin, link.pinHash);
      if (!ok) {
        res.status(401).json({ error: 'Invalid PIN code' });
        return;
      }
    }
    await fleetDb.incrementEtaView(token);
    const vehicle = fleetDb.getAllVehicles().find((v) => v.id === link.vehicleId);
    res.json({
      verified: true,
      orderReference: link.orderReference,
      customerName: link.customerName,
      destinationAddress: link.destinationAddress,
      etaMinutes: link.etaMinutes,
      vehicle: vehicle
        ? {
            plateCode: vehicle.plateCode,
            latitude: vehicle.latitude,
            longitude: vehicle.longitude,
            speedKmH: vehicle.speedKmH,
            currentLocationName: vehicle.currentLocationName,
          }
        : null,
    });
  });

  // ---------------------------------------------------------------------------
  // Traccar Webhook Ingestion & Simulator Packet Endpoint
  // ---------------------------------------------------------------------------
  app.post('/api/ingest/traccar', async (req, res) => {
    const configuredSecret = process.env.TRACCAR_INGEST_SECRET?.trim();
    if (configuredSecret) {
      const provided = String(req.headers['x-traccar-secret'] || '');
      if (!provided || !timingSafeEqualString(provided, configuredSecret)) {
        res.status(401).json({ error: 'Unauthorized Traccar ingest request' });
        return;
      }
    } else {
      // Without a configured webhook secret, require an authenticated operator token
      const token = extractBearerToken(req);
      const payload = token ? verifyAuthToken(token) : null;
      if (!payload || (payload.role !== 'admin' && payload.role !== 'manager')) {
        res.status(401).json({ error: 'Ingest requires TRACCAR_INGEST_SECRET or operator auth' });
        return;
      }
    }

    const body = req.body as {
      position?: {
        deviceId?: number;
        latitude?: number;
        longitude?: number;
        speed?: number;
        course?: number;
        attributes?: Record<string, unknown>;
      };
      device?: {
        id?: number;
        uniqueId?: string;
      };
      event?: {
        type?: string;
      };
    };

    const packetInput = {
      traccarDeviceId: body.device?.id ?? body.position?.deviceId,
      uniqueId: body.device?.uniqueId,
      latitude: body.position?.latitude,
      longitude: body.position?.longitude,
      speedKnots: body.position?.speed,
      headingDeg: body.position?.course,
      ignition:
        typeof body.position?.attributes?.ignition === 'boolean'
          ? body.position.attributes.ignition
          : undefined,
      eventType: body.event?.type,
    };

    // Fast async ingestion via BullMQ when Redis is available
    const queued = await fleetQueues.enqueueTelemetryIngest(packetInput);
    if (queued.queued) {
      res.status(202).json({ ok: true, queued: true, jobId: queued.jobId });
      return;
    }

    // Inline fallback for standalone no-Redis preview mode
    const result = await processTelemetryPacket(packetInput);

    if (result.vehicle) {
      realtimeHub.broadcastVehicleUpdate(result.vehicle);
    }
    for (const alert of result.generatedAlerts) {
      realtimeHub.broadcastAlert(alert);
    }

    res.json({ ok: true, queued: false, alertsGenerated: result.generatedAlerts.length });
  });

  app.post('/api/simulator/packet', requireAuth, requireRoles('admin', 'manager'), async (req, res) => {
    const { vehicleId, speedDelta, fuelDelta } = req.body as {
      vehicleId?: string;
      speedDelta?: number;
      fuelDelta?: number;
    };
    const existing = fleetDb.getAllVehicles().find((v) => v.id === vehicleId);
    if (!existing) {
      res.status(404).json({ error: 'Vehicle not found' });
      return;
    }

    const nextSpeed = Math.max(0, Math.min(130, existing.speedKmH + (Number(speedDelta) || 0)));
    const nextFuel = Math.max(5, Math.min(100, existing.fuelLevelPct + (Number(fuelDelta) || 0)));
    const result = await processTelemetryPacket({
      vehicleId: existing.id,
      speedKmH: nextSpeed,
      fuelLevelPct: nextFuel,
    });

    if (result.vehicle) {
      realtimeHub.broadcastVehicleUpdate(result.vehicle);
    }
    for (const alert of result.generatedAlerts) {
      realtimeHub.broadcastAlert(alert);
    }

    res.json(result);
  });

  // Schedule CNDP 6-month retention cleanup via BullMQ (single-run across replicas),
  // falling back to in-process interval only in standalone mode without Redis.
  let cndpInterval: ReturnType<typeof setInterval> | null = null;
  const scheduledViaQueue = await fleetQueues.scheduleRepeatableMaintenanceJobs().catch(() => false);
  if (!scheduledViaQueue) {
    cndpInterval = setInterval(() => {
      fleetDb.purgeExpiredTelemetryCNDP().catch((err) => {
        console.error('[CNDP] Retention purge error:', err);
      });
    }, 24 * 60 * 60 * 1000);
  }

  // Dev uses Vite middleware; production serves static dist/ only if SERVE_STATIC !== 'false'
  // (in Docker Compose, Caddy 2 serves the compiled frontend directly).
  const serveStatic = process.env.SERVE_STATIC !== 'false';
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (serveStatic) {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    app.use((_req, res) => {
      res.status(404).json({ error: 'API route not found' });
    });
  }

  const server = http.createServer(app);
  await realtimeHub.attach(server);

  const port = Number(process.env.PORT || 3000);
  server.listen(port, '0.0.0.0', () => {
    console.log(
      `[FlotteMaestro] Server listening on port ${port} (storage=${fleetDb.getStorageMode()}, queues=${
        fleetQueues.isEnabled() ? 'bullmq' : 'inline'
      }, serveStatic=${serveStatic})`
    );
  });

  const shutdown = async () => {
    console.log('[FlotteMaestro] Shutting down gracefully...');
    if (cndpInterval) clearInterval(cndpInterval);
    server.close();
    await Promise.allSettled([realtimeHub.close(), fleetQueues.close(), fleetDb.close()]);
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

bootstrapServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
