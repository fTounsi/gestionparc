import React, { useState, useEffect } from 'react';
import { 
  mockUsers, 
  mockVehicles, 
  mockTrackers, 
  mockGeofences, 
  mockAlerts, 
  mockTripReplay,
  mockDrivers
} from './data/initialData';
import { 
  Vehicle, 
  Tracker, 
  AlertNotification, 
  AlertRulesConfig,
  FuelIncidentRecord,
  FuelRefillRecord,
  GeofenceZone, 
  TripHistory, 
  User, 
  Driver,
  DriverAward,
  ActiveSidebarTab,
  TopNavMode
} from './types/fleet';
import {
  normalizeVehiclesWithDivisions,
  normalizeDriversWithAssignments,
  syncDriversAndVehiclesAssignment,
  getDefaultDivisionForDepartment,
  getCurrentMonthKeyAndLabel,
  getDriverAssignedVehicleIds,
} from './utils/fleetOrganization';
import { Language } from './i18n/translations';
import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { DashboardView } from './components/Dashboard/DashboardView';
import { LiveTrackingHub } from './components/Map/LiveTrackingHub';
import { TripReplayPlayer } from './components/Map/TripReplayPlayer';
import { TrackerList } from './components/Trackers/TrackerList';
import { AlertsPanel } from './components/Alerts/AlertsPanel';
import { ReportsView } from './components/Reports/ReportsView';
import { ArchitectureViewer } from './components/Architecture/ArchitectureViewer';
import { MobileAppView } from './components/MobilePreview/MobileAppView';
import { VehicleList } from './components/Vehicles/VehicleList';
import { VehicleModal } from './components/Vehicles/VehicleModal';
import { LoginPreviewModal } from './components/Modals/LoginPreviewModal';
import { TelematicsSimulator } from './components/Simulator/TelematicsSimulator';
import { ApiGatewayView } from './components/Api/ApiGatewayView';
import { GeofencesView } from './components/Geofences/GeofencesView';
import { FuelIntelligenceView } from './components/Fuel/FuelIntelligenceView';
import { LiveEtaSharingView } from './components/Eta/LiveEtaSharingView';
import { PredictiveMaintenanceView } from './components/Maintenance/PredictiveMaintenanceView';
import { UsersPermissionsView } from './components/Governance/UsersPermissionsView';
import { OrganizationProfileView } from './components/Governance/OrganizationProfileView';
import { DriverManagementView } from './components/Drivers/DriverManagementView';
import { ClientDemoModal } from './components/Demo/ClientDemoModal';
import { evaluateGeofenceBreach } from './utils/telemetryLogic';
import { apiClient } from './services/apiClient';
import { CheckCircle2, BellRing, X } from 'lucide-react';

const STORAGE_KEYS = {
  LANG: 'flottemaestro_lang_v1',
  DARK: 'flottemaestro_dark_v1',
};

function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [lang, setLang] = useState<Language>(() => loadFromStorage<Language>(STORAGE_KEYS.LANG, 'fr'));
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [allUsers, setAllUsers] = useState<User[]>(mockUsers);
  const [currentUser, setCurrentUser] = useState<User>(mockUsers[0]);
  const [vehicles, setVehicles] = useState<Vehicle[]>(() => normalizeVehiclesWithDivisions(mockVehicles));
  const [trackers, setTrackers] = useState<Tracker[]>(mockTrackers);
  const [geofences, setGeofences] = useState<GeofenceZone[]>(mockGeofences);
  const [alerts, setAlerts] = useState<AlertNotification[]>(mockAlerts);
  const [alertRules, setAlertRules] = useState<AlertRulesConfig>({
    speedThreshold: 100,
    serviceHourStart: '07:30',
    serviceHourEnd: '18:30',
    idleStopLimitMin: 30,
  });
  const [fuelRefills, setFuelRefills] = useState<FuelRefillRecord[]>([]);
  const [fuelIncidents, setFuelIncidents] = useState<FuelIncidentRecord[]>([]);
  const [drivers, setDrivers] = useState<Driver[]>(() =>
    normalizeDriversWithAssignments(mockDrivers, normalizeVehiclesWithDivisions(mockVehicles))
  );
  const [driverAwards, setDriverAwards] = useState<DriverAward[]>([]);
  
  // Navigation State
  const [topNavMode, setTopNavMode] = useState<TopNavMode>('portal');
  const [activeSidebarTab, setActiveSidebarTab] = useState<ActiveSidebarTab>('dashboard');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [darkMode, setDarkMode] = useState<boolean>(() => loadFromStorage<boolean>(STORAGE_KEYS.DARK, false));
  
  // Selection and Modal State
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>('veh-1');
  const [isAddVehicleOpen, setIsAddVehicleOpen] = useState(false);
  const [isLoginPreviewOpen, setIsLoginPreviewOpen] = useState(false);
  const [replayVehicleTrip, setReplayVehicleTrip] = useState<{ trip: TripHistory; vehicle: Vehicle } | null>(null);
  const [simulationTick, setSimulationTick] = useState(0);
  const [systemToast, setSystemToast] = useState<string | null>(null);

  // Browser Notifications API State
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission>('default');
  const [showPermissionBanner, setShowPermissionBanner] = useState<boolean>(true);

  // Persist UI-only preferences to localStorage
  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEYS.LANG, JSON.stringify(lang)); } catch { /* ignore */ }
  }, [lang]);

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEYS.DARK, JSON.stringify(darkMode)); } catch { /* ignore */ }
  }, [darkMode]);

  // Load initial fleet snapshot from backend & connect real-time WebSocket when authenticated
  const syncFleetFromServer = async () => {
    try {
      const state = await apiClient.getFleetState();
      setCurrentUser(state.user);
      setAllUsers(state.users);
      setVehicles(normalizeVehiclesWithDivisions(state.vehicles));
      setTrackers(state.trackers);
      setGeofences(state.geofences);
      setAlerts(state.alerts);
      if (state.alertRules) setAlertRules(state.alertRules);
      setFuelRefills(state.fuelRefills || []);
      setFuelIncidents(state.fuelIncidents || []);
      setDrivers(normalizeDriversWithAssignments(state.drivers, state.vehicles));
      setDriverAwards(state.driverAwards || []);
    } catch (err) {
      console.error('Failed to sync fleet state from server:', err);
    }
  };

  const vehiclesRef = React.useRef<Vehicle[]>(vehicles);
  useEffect(() => {
    vehiclesRef.current = vehicles;
  }, [vehicles]);

  useEffect(() => {
    if (!isAuthenticated) return;

    syncFleetFromServer();

    const disconnect = apiClient.connectFleetSocket((event) => {
      if (event.type === 'fleet:snapshot') {
        const nextVehicles = normalizeVehiclesWithDivisions(event.payload.vehicles);
        setVehicles(nextVehicles);
        setAlerts(event.payload.alerts);
        setDrivers(normalizeDriversWithAssignments(event.payload.drivers, nextVehicles));
        setDriverAwards(event.payload.driverAwards || []);
      } else if (event.type === 'vehicle:updated') {
        setVehicles((prev) => {
          const exists = prev.some((v) => v.id === event.payload.id);
          return exists
            ? prev.map((v) => (v.id === event.payload.id ? event.payload : v))
            : [event.payload, ...prev];
        });
        setSimulationTick((t) => t + 1);
      } else if (event.type === 'vehicle:deleted') {
        setVehicles((prev) => prev.filter((v) => v.id !== event.payload.vehicleId));
      } else if (event.type === 'tracker:synced') {
        setTrackers(event.payload.trackers);
        setVehicles(normalizeVehiclesWithDivisions(event.payload.vehicles));
      } else if (event.type === 'driver:updated') {
        if (event.payload.vehicles) {
          const nextVehicles = normalizeVehiclesWithDivisions(event.payload.vehicles);
          setVehicles(nextVehicles);
          setDrivers(normalizeDriversWithAssignments(event.payload.drivers, nextVehicles));
        } else {
          setDrivers((prevDrivers) =>
            normalizeDriversWithAssignments(event.payload.drivers || prevDrivers, vehiclesRef.current)
          );
        }
      } else if (event.type === 'geofence:synced') {
        setGeofences(event.payload.geofences);
      } else if (event.type === 'alert:created') {
        setAlerts((prev) => {
          if (prev.some((a) => a.id === event.payload.id)) return prev;
          return [event.payload, ...prev];
        });
      } else if (event.type === 'alert:updated') {
        setAlerts((prev) => prev.map((a) => (a.id === event.payload.id ? event.payload : a)));
      } else if (event.type === 'award:updated') {
        setDriverAwards(event.payload.driverAwards || []);
      }
    });

    return () => {
      disconnect();
    };
  }, [isAuthenticated, currentUser.id]);

  // Reset all persisted data back to default Moroccan enterprise demo dataset
  const handleResetDemoData = async () => {
    try {
      await apiClient.resetDemoData();
      await syncFleetFromServer();
    } catch {
      const normalizedMockVehicles = normalizeVehiclesWithDivisions(mockVehicles);
      const normalizedMockDrivers = normalizeDriversWithAssignments(mockDrivers, normalizedMockVehicles);
      setAllUsers(mockUsers);
      setCurrentUser(mockUsers[0]);
      setVehicles(normalizedMockVehicles);
      setTrackers(mockTrackers);
      setGeofences(mockGeofences);
      setAlerts(mockAlerts);
      setDrivers(normalizedMockDrivers);
      setDriverAwards([]);
    }
    setSelectedVehicleId('veh-1');
    setSystemToast(
      lang === 'ar'
        ? 'تمت استعادة البيانات الافتراضية للأسطول بنجاح.'
        : lang === 'en'
        ? 'Default Moroccan fleet dataset restored.'
        : 'Données par défaut de la flotte restaurées avec succès.'
    );
    setTimeout(() => setSystemToast(null), 4000);
  };

  // Check initial browser notification permission on mount
  useEffect(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      setNotificationPermission(Notification.permission);
    }
  }, []);

  // Sync dark mode class to HTML document element
  useEffect(() => {
    if (typeof document !== 'undefined') {
      if (darkMode) {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
    }
  }, [darkMode]);

  // Web Audio API Synthesizer: Urgent telematics warning chime
  const playAlertSound = () => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sawtooth';
      // Dual high-pitch beep for telematics critical alarms
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.frequency.setValueAtTime(1174, ctx.currentTime + 0.12);
      osc.frequency.setValueAtTime(880, ctx.currentTime + 0.24);
      osc.frequency.setValueAtTime(1174, ctx.currentTime + 0.36);

      gain.gain.setValueAtTime(0.18, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.5);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + 0.5);
    } catch {
      // Audio autoplay policy might require prior user interaction
    }
  };

  // Request browser notification permission explicitly
  const requestNotificationPermission = async () => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      try {
        const permission = await Notification.requestPermission();
        setNotificationPermission(permission);
        if (permission === 'granted') {
          playAlertSound();
          try {
            new Notification(
              lang === 'ar' ? '✅ تم تفعيل إشعارات الطوارئ' : '✅ Notifications Télématiques Activées',
              {
                body: lang === 'ar'
                  ? 'ستصلك تنبيهات فورية عن حوادث السرقة، الخروج من النطاق، وسحب الوقود حتى عند تصغير المتصفح.'
                  : 'Vous recevrez des alertes instantanées lors d\'incidents critiques (vol, géofence, siphonnage) même en arrière-plan.',
                icon: 'https://images.unsplash.com/photo-1549399542-7e3f8b79c341?w=128&auto=format&fit=crop&q=80',
                tag: 'flottemaestro-notif-enabled',
              }
            );
          } catch (e) {
            console.warn(e);
          }
        }
        return permission;
      } catch (err) {
        console.error('Error requesting notification permission:', err);
      }
    }
    return 'default';
  };

  // Trigger background browser notification for critical telematics events
  const triggerBrowserNotification = (alert: AlertNotification) => {
    // Sound alarm chime
    playAlertSound();

    // If tab is in background, update document.title to flash alert warning
    if (typeof document !== 'undefined') {
      const alertTitleShort = lang === 'ar' && alert.titleAr ? alert.titleAr : alert.title;
      document.title = `⚠️ [ALERTE] ${alert.vehiclePlate} : ${alertTitleShort.slice(0, 30)}...`;
    }

    if (typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'granted') {
        try {
          const title = lang === 'ar' && alert.titleAr ? alert.titleAr : alert.title;
          const body = lang === 'ar' && alert.messageAr ? alert.messageAr : alert.message;

          const n = new Notification(`⚠️ ALERTE FLOTTE : ${title}`, {
            body: `${body}\nVéhicule: ${alert.vehiclePlate} • FlotteMaestro GPS`,
            icon: 'https://images.unsplash.com/photo-1549399542-7e3f8b79c341?w=128&auto=format&fit=crop&q=80',
            badge: 'https://images.unsplash.com/photo-1549399542-7e3f8b79c341?w=64&auto=format&fit=crop&q=80',
            tag: `alert-${alert.id}`,
            requireInteraction: true, // Keep notification active until user sees it
          });

          n.onclick = () => {
            window.focus();
            setTopNavMode('portal');
            setActiveSidebarTab('alerts');
            setSelectedVehicleId(alert.vehicleId);
            n.close();
          };
        } catch (err) {
          console.warn('Could not launch desktop notification:', err);
        }
      }
    }
  };

  // Centralized alert dispatcher
  const pushNewAlert = (newAlert: AlertNotification) => {
    setAlerts((prev) => (prev.some((a) => a.id === newAlert.id) ? prev : [newAlert, ...prev]));
    if (newAlert.severity === 'critical') {
      triggerBrowserNotification(newAlert);
    }
    if (isAuthenticated) {
      apiClient.createAlert(newAlert).catch((err) => {
        console.warn('Alert persist error:', err);
      });
    }
  };

  // Driver Assignment and Management Handlers (1-to-many with active vehicle marker)
  const handleAssignDriverVehicles = (
    driverId: string,
    vehicleIds: string[],
    activeVehicleId?: string
  ) => {
    const synced = syncDriversAndVehiclesAssignment(
      drivers,
      vehicles,
      driverId,
      vehicleIds,
      activeVehicleId
    );
    setDrivers(synced.drivers);
    setVehicles(synced.vehicles);
    apiClient.assignDriverVehicles(driverId, vehicleIds, activeVehicleId).catch((err) => {
      console.error('Failed to persist driver vehicle assignment:', err);
    });
  };

  const handleAssignDriver = (driverId: string, vehicleId?: string) => {
    handleAssignDriverVehicles(driverId, vehicleId ? [vehicleId] : [], vehicleId);
  };

  const handleAddDriver = (newDriver: Driver) => {
    const normalized = normalizeDriversWithAssignments([newDriver], vehicles)[0];
    setDrivers((prev) => [normalized, ...prev]);
    apiClient.createDriver(normalized).catch((err) => {
      console.error('Failed to create driver on server:', err);
    });
  };

  const handleUpdateDriver = (updatedDriver: Driver) => {
    const normalized = normalizeDriversWithAssignments([updatedDriver], vehicles)[0];
    setDrivers((prev) => prev.map((d) => (d.id === normalized.id ? normalized : d)));
    apiClient.updateDriver(normalized).catch((err) => {
      console.error('Failed to update driver on server:', err);
    });
  };

  const handleAwardDriverOfMonth = (award: DriverAward) => {
    setDriverAwards((prev) => {
      const filtered = prev.filter((item) => item.monthKey !== award.monthKey);
      return [award, ...filtered];
    });
    apiClient.saveAward(award).catch((err) => {
      console.error('Failed to persist award on server:', err);
    });
    setSystemToast(
      lang === 'ar'
        ? `تم منح لقب سائق الشهر (${award.monthLabel}) لـ ${award.driverName}`
        : lang === 'en'
        ? `Chauffeur du mois (${award.monthLabel}) awarded to ${award.driverName}`
        : `Trophée Chauffeur du mois (${award.monthLabel}) décerné à ${award.driverName}`
    );
    setTimeout(() => setSystemToast(null), 4000);
  };

  // Trigger test critical alert with notification
  const handleTriggerTestAlert = () => {
    const testVeh = vehicles.find((v) => v.id === selectedVehicleId) || vehicles[0];
    const testAlert: AlertNotification = {
      id: `alt-test-${Date.now()}`,
      type: 'power_cut',
      severity: 'critical',
      vehicleId: testVeh.id,
      vehiclePlate: testVeh.plate,
      title: 'TEST NOTIFICATION BUREAU : Alerte Critique Télématique',
      titleAr: 'اختبار إشعار المتصفح : تنبيه طارئ في الخلفية',
      message: 'Test réussi ! Le système d\'alerte sonore et les notifications OS en arrière-plan fonctionnent correctement.',
      messageAr: 'تم الاختبار بنجاح ! نظام التنبيه الصوتي وإشعارات المتصفح في الخلفية يعملان بدون مشاكل.',
      timestamp: "À l'instant",
      latitude: testVeh.latitude,
      longitude: testVeh.longitude,
      acknowledged: false,
      speed: testVeh.speedKmH,
    };
    pushNewAlert(testAlert);
  };

  // Sync RTL and lang attributes & restore title on tab focus
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';

    const handleVisibilityChange = () => {
      if (!document.hidden) {
        document.title = lang === 'ar'
          ? 'FLOTTEMAESTRO | إدارة ومراقبة الأسطول عبر GPS'
          : 'FLOTTEMAESTRO | Plateforme Télématique & Gestion de Flotte GPS';
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [lang]);

  // Telemetry loop: gentle realistic movement for active vehicles
  useEffect(() => {
    const timer = setInterval(() => {
      setVehicles((prev) =>
        prev.map((v) => {
          if (v.status === 'active' && v.speedKmH > 5) {
            // slight delta around Casablanca highway
            const deltaLat = (Math.random() - 0.49) * 0.0004;
            const deltaLng = (Math.random() - 0.49) * 0.0004;
            const speedFluctuation = Math.floor((Math.random() - 0.5) * 4);
            const newSpeed = Math.max(45, Math.min(95, v.speedKmH + speedFluctuation));

            return {
              ...v,
              latitude: Number((v.latitude + deltaLat).toFixed(5)),
              longitude: Number((v.longitude + deltaLng).toFixed(5)),
              speedKmH: newSpeed,
              lastUpdate: 'Just now',
            };
          }
          return v;
        })
      );
      setSimulationTick((t) => t + 1);
    }, 4000);

    return () => clearInterval(timer);
  }, []);

  // Action handlers
  const handleToggleImmobilizer = (vehicleId: string) => {
    setVehicles((prev) =>
      prev.map((v) => {
        if (v.id === vehicleId) {
          const willBeCut = !v.immobilizerActive;
          return {
            ...v,
            immobilizerActive: willBeCut,
            status: willBeCut ? 'stopped' : v.status,
            speedKmH: willBeCut ? 0 : v.speedKmH,
            ignition: !willBeCut,
          };
        }
        return v;
      })
    );
    apiClient
      .toggleImmobilizer(vehicleId)
      .then((res) => {
        setVehicles((prev) => prev.map((v) => (v.id === res.vehicle.id ? res.vehicle : v)));
        if (res.alert) {
          setAlerts((prev) => (prev.some((a) => a.id === res.alert!.id) ? prev : [res.alert!, ...prev]));
          if (res.alert.severity === 'critical') triggerBrowserNotification(res.alert);
        }
      })
      .catch((err) => {
        console.error('Failed to execute immobilizer command:', err);
      });
  };

  // Two-way synchronization: Bind Tracker to Vehicle
  const handleBindTracker = (trackerId: string, vehicleId: string) => {
    // 1. Update vehicles:
    setVehicles((prev) =>
      prev.map((v) => {
        if (v.id === vehicleId) {
          return { ...v, trackerId };
        }
        if (v.trackerId === trackerId) {
          return { ...v, trackerId: undefined };
        }
        return v;
      })
    );

    // 2. Update trackers:
    setTrackers((prev) =>
      prev.map((t) => {
        if (t.id === trackerId) {
          return { ...t, vehicleId };
        }
        if (t.vehicleId === vehicleId) {
          return { ...t, vehicleId: undefined };
        }
        return t;
      })
    );

    apiClient.bindTracker(trackerId, vehicleId).catch((err) => {
      console.error('Failed to bind tracker on server:', err);
    });
  };

  // Two-way synchronization: Unbind Tracker from Vehicle
  const handleUnbindTracker = (targetId: string, isVehicleId = false) => {
    let targetVehicleId: string | undefined;
    let targetTrackerId: string | undefined;

    if (isVehicleId) {
      targetVehicleId = targetId;
      const veh = vehicles.find((v) => v.id === targetId);
      targetTrackerId = veh?.trackerId;
    } else {
      targetTrackerId = targetId;
      const tr = trackers.find((t) => t.id === targetId);
      targetVehicleId = tr?.vehicleId || vehicles.find((v) => v.trackerId === targetId)?.id;
    }

    setVehicles((prev) =>
      prev.map((v) => {
        if (v.id === targetVehicleId || (targetTrackerId && v.trackerId === targetTrackerId)) {
          return { ...v, trackerId: undefined };
        }
        return v;
      })
    );

    setTrackers((prev) =>
      prev.map((t) => {
        if (t.id === targetTrackerId || (targetVehicleId && t.vehicleId === targetVehicleId)) {
          return { ...t, vehicleId: undefined };
        }
        return t;
      })
    );

    apiClient.unbindTracker(targetId, isVehicleId).catch((err) => {
      console.error('Failed to unbind tracker on server:', err);
    });
  };

  // Vehicles CRUD: Create or Update
  const handleSaveVehicle = (vehicleData: Partial<Vehicle>) => {
    const isEdit = !!vehicleData.id && vehicles.some((v) => v.id === vehicleData.id);

    if (isEdit) {
      const existingId = vehicleData.id!;
      const oldVehicle = vehicles.find((v) => v.id === existingId);
      const oldTrackerId = oldVehicle?.trackerId;
      const newTrackerId = vehicleData.trackerId;

      setVehicles((prev) =>
        prev.map((v) => (v.id === existingId ? ({ ...v, ...vehicleData } as Vehicle) : v))
      );

      if (oldTrackerId !== newTrackerId) {
        if (oldTrackerId) {
          setTrackers((prev) =>
            prev.map((t) => (t.id === oldTrackerId ? { ...t, vehicleId: undefined } : t))
          );
        }
        if (newTrackerId) {
          setTrackers((prev) =>
            prev.map((t) => {
              if (t.id === newTrackerId) return { ...t, vehicleId: existingId };
              if (t.vehicleId === existingId) return { ...t, vehicleId: undefined };
              return t;
            })
          );
        }
      }

      apiClient.updateVehicle(existingId, vehicleData).catch((err) => {
        console.error('Failed to update vehicle on server:', err);
      });
    } else {
      const newVehId = vehicleData.id || `veh-${Date.now()}`;
      const newDept = vehicleData.department || 'Direction Flotte Poids Lourds';
      const newV: Vehicle = {
        id: newVehId,
        plate: vehicleData.plate || '00000 | أ | 1',
        plateCode: vehicleData.plateCode || '99999-A-1',
        brand: vehicleData.brand || 'Volvo',
        model: vehicleData.model || 'FH16',
        year: vehicleData.year || 2024,
        type: vehicleData.type || 'truck',
        department: newDept,
        division: vehicleData.division || getDefaultDivisionForDepartment(newDept),
        fleetGroup: 'Flotte Entreprise',
        status: vehicleData.status || 'active',
        assignedManagerId: currentUser.id,
        assignedViewerIds: [],
        assignedDriver: vehicleData.assignedDriver,
        fuelLevelPct: vehicleData.fuelLevelPct ?? 85,
        speedKmH: vehicleData.speedKmH ?? 60,
        latitude: vehicleData.latitude ?? 33.5731,
        longitude: vehicleData.longitude ?? -7.5898,
        headingDeg: 45,
        lastUpdate: lang === 'fr' ? "À l'instant" : 'الآن',
        odometerKm: vehicleData.odometerKm ?? 95000,
        todayDistanceKm: vehicleData.todayDistanceKm ?? 0,
        ignition: true,
        batteryLevelPct: 98,
        batteryVoltage: 24.2,
        currentLocationName: vehicleData.currentLocationName || 'Casablanca Port Terminal',
        immobilizerActive: false,
        ecoScore: 92,
        trackerId: vehicleData.trackerId,
      };

      setVehicles((prev) => [newV, ...prev]);

      if (vehicleData.trackerId) {
        setTrackers((prev) =>
          prev.map((t) => (t.id === vehicleData.trackerId ? { ...t, vehicleId: newVehId } : t))
        );
      }

      apiClient.createVehicle(newV).catch((err) => {
        console.error('Failed to create vehicle on server:', err);
      });
    }
    setIsAddVehicleOpen(false);
  };

  const handleAddVehicle = handleSaveVehicle;

  // Vehicles CRUD: Delete
  const handleDeleteVehicle = (vehicleId: string) => {
    const targetVeh = vehicles.find((v) => v.id === vehicleId);
    const boundTrackerId = targetVeh?.trackerId;

    setVehicles((prev) => prev.filter((v) => v.id !== vehicleId));

    if (boundTrackerId) {
      setTrackers((prev) =>
        prev.map((t) => (t.id === boundTrackerId ? { ...t, vehicleId: undefined } : t))
      );
    }

    setDrivers((prev) =>
      prev.map((d) => {
        const currentIds = getDriverAssignedVehicleIds(d);
        if (!currentIds.includes(vehicleId)) return d;
        const remainingIds = currentIds.filter((id) => id !== vehicleId);
        const nextActive =
          d.assignedVehicleId === vehicleId
            ? remainingIds[0]
            : d.assignedVehicleId;
        return {
          ...d,
          assignedVehicleIds: remainingIds,
          assignedVehicleId: nextActive,
        };
      })
    );

    apiClient.deleteVehicle(vehicleId).catch((err) => {
      console.error('Failed to delete vehicle on server:', err);
    });
  };

  // Trackers CRUD: Create
  const handleAddTracker = (trackerData: Omit<Tracker, 'id'>) => {
    apiClient
      .createTracker(trackerData)
      .then((res) => {
        setTrackers(res.trackers);
        setVehicles(normalizeVehiclesWithDivisions(res.vehicles));
      })
      .catch((err) => {
        console.error('Failed to create tracker on server:', err);
      });
  };

  // Trackers CRUD: Update
  const handleUpdateTracker = (updatedTracker: Tracker) => {
    setTrackers((prev) =>
      prev.map((t) => (t.id === updatedTracker.id ? updatedTracker : t))
    );
    apiClient
      .updateTracker(updatedTracker)
      .then((res) => {
        setTrackers(res.trackers);
        setVehicles(normalizeVehiclesWithDivisions(res.vehicles));
      })
      .catch((err) => {
        console.error('Failed to update tracker on server:', err);
      });
  };

  // Trackers CRUD: Delete
  const handleDeleteTracker = (trackerId: string) => {
    const targetTracker = trackers.find((t) => t.id === trackerId);
    const boundVehId = targetTracker?.vehicleId || vehicles.find((v) => v.trackerId === trackerId)?.id;

    setTrackers((prev) => prev.filter((t) => t.id !== trackerId));

    if (boundVehId) {
      setVehicles((prev) =>
        prev.map((v) => (v.id === boundVehId ? { ...v, trackerId: undefined } : v))
      );
    }

    apiClient.deleteTracker(trackerId).catch((err) => {
      console.error('Failed to delete tracker on server:', err);
    });
  };

  const handleOpenReplay = (vehicleId: string) => {
    const v = vehicles.find((item) => item.id === vehicleId);
    if (v) {
      setReplayVehicleTrip({
        trip: mockTripReplay,
        vehicle: v,
      });
    }
  };

  const handleSimulatorPacket = (vehicleId: string, speedDelta: number, fuelDelta: number) => {
    apiClient
      .injectSimulatorPacket(vehicleId, speedDelta, fuelDelta)
      .then((res) => {
        if (res.vehicle) {
          setVehicles((prev) => prev.map((v) => (v.id === res.vehicle!.id ? res.vehicle! : v)));
        }
        if (res.generatedAlerts?.length) {
          setAlerts((prev) => {
            const seen = new Set(prev.map((a) => a.id));
            const added = res.generatedAlerts.filter((a) => !seen.has(a.id));
            return [...added, ...prev];
          });
        }
      })
      .catch((err) => {
        console.error('Failed to inject simulator packet:', err);
      });
  };

  const unreadAlerts = alerts.filter((a) => !a.acknowledged);
  const currentMonthKey = getCurrentMonthKeyAndLabel(lang).monthKey;
  const currentMonthAward = driverAwards.find((a) => a.monthKey === currentMonthKey) || null;

  const handleRunDemoScenario = (scenarioId: string) => {
    if (scenarioId === 'theft_killswitch') {
      setSelectedVehicleId('veh-1');
      setTopNavMode('portal');
      setActiveSidebarTab('map');
      setVehicles((prev) =>
        prev.map((v) => {
          if (v.id === 'veh-1') {
            return {
              ...v,
              immobilizerActive: true,
              status: 'stopped',
              speedKmH: 0,
              ignition: false,
            };
          }
          return v;
        })
      );
      const theftAlert: AlertNotification = {
        id: `alt-theft-${Date.now()}`,
        type: 'power_cut',
        severity: 'critical',
        vehicleId: 'veh-1',
        vehiclePlate: '12345-A-1',
        title: 'VOL DÉTECTÉ & COUPURE MOTEUR IMMÉDIATE (12345-A-1)',
        titleAr: 'تم رصد محاولة سرقة وتفعيل قاطع المحرك الفوري: 12345-A-1',
        message: 'Tentative de démarrage non autorisée. Télé-coupure relais exécutée avec succès.',
        messageAr: 'تم إيقاف الشاحنة إجبارياً عن بعد بنجاح عبر قاطع التشغيل.',
        timestamp: "À l'instant",
        latitude: 33.6820,
        longitude: -7.3820,
        acknowledged: false,
        speed: 0
      };
      pushNewAlert(theftAlert);
    } else if (scenarioId === 'fuel_siphoning') {
      setTopNavMode('portal');
      setActiveSidebarTab('fuel');
      const fuelTheftAlert: AlertNotification = {
        id: `alt-fuel-${Date.now()}`,
        type: 'power_cut',
        severity: 'critical',
        vehicleId: 'veh-3',
        vehiclePlate: '88776-B-6',
        title: 'SIPHONNAGE CARBURANT DÉTECTÉ (-55L en stationnement)',
        titleAr: 'إنذار سحب وقود مشبوه (-55 لتر أثناء التوقف)',
        message: 'Chute brutale de niveau relevée par sonde ultrasons à Ain Harrouda.',
        messageAr: 'هبوط مفاجئ في مستوى خزان الشاحنة تم رصده عبر المجسات.',
        timestamp: "À l'instant",
        latitude: 33.5680,
        longitude: -7.6180,
        acknowledged: false,
      };
      pushNewAlert(fuelTheftAlert);
    } else if (scenarioId === 'geofence_breach') {
      setTopNavMode('portal');
      setActiveSidebarTab('geofences');
      const geofenceAlert: AlertNotification = {
        id: `alt-geo-${Date.now()}`,
        type: 'geofence_exit',
        severity: 'critical',
        vehicleId: 'veh-2',
        vehiclePlate: '90123-A-1',
        title: 'FRANCHISSEMENT DE ZONE NON AUTORISÉ : Port de Casablanca',
        titleAr: 'خروج غير مرخص به من نطاق ميناء الدار البيضاء',
        message: 'Scania R450 a quitté le périmètre assigné après les heures d\'exploitation.',
        messageAr: 'غادرت الشاحنة النطاق الجغرافي المحدد خارج أوقات العمل الرسمية.',
        timestamp: "À l'instant",
        latitude: 33.6450,
        longitude: -7.4920,
        acknowledged: false,
      };
      pushNewAlert(geofenceAlert);
    } else if (scenarioId === 'live_eta_preview') {
      setTopNavMode('portal');
      setActiveSidebarTab('eta');
    } else if (scenarioId === 'obd_dtc_scan') {
      setTopNavMode('portal');
      setActiveSidebarTab('maintenance');
    } else if (scenarioId === 'driver_management_demo') {
      setTopNavMode('portal');
      setActiveSidebarTab('drivers');
    }
  };

  if (!isAuthenticated) {
    return (
      <LoginPreviewModal
        isFullScreen
        lang={lang}
        users={allUsers}
        onLogin={(selectedUser) => {
          if (selectedUser) {
            setCurrentUser(selectedUser);
          }
          setIsAuthenticated(true);
        }}
      />
    );
  }

  return (
    <div className={`min-h-screen flex flex-col font-sans selection:bg-emerald-500 selection:text-white ${
      darkMode ? 'dark bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'
    } transition-colors`}>
      {/* Dual Row Top Header */}
      <Header
        topNavMode={topNavMode}
        onSelectTopNav={(mode) => {
          if (mode === 'login_preview') {
            setIsLoginPreviewOpen(true);
          } else {
            setTopNavMode(mode);
            setReplayVehicleTrip(null);
          }
        }}
        lang={lang}
        onSelectLang={(l) => setLang(l)}
        currentUser={currentUser}
        allUsers={allUsers}
        onSelectUser={(u) => {
          if (currentUser.role === 'admin') {
            apiClient
              .switchRolePreview(u.id)
              .then((res) => {
                setCurrentUser(res.user);
              })
              .catch(() => setIsLoginPreviewOpen(true));
          } else {
            setIsLoginPreviewOpen(true);
          }
        }}
        isSidebarCollapsed={isSidebarCollapsed}
        onToggleSidebar={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
        unreadAlertsCount={unreadAlerts.length}
        onOpenAlerts={() => {
          setTopNavMode('portal');
          setActiveSidebarTab('alerts');
        }}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode(!darkMode)}
        notificationPermission={notificationPermission}
        onRequestNotificationPermission={requestNotificationPermission}
        onResetData={handleResetDemoData}
        onLogout={() => {
          apiClient.logout();
          setIsAuthenticated(false);
        }}
      />

      {/* Browser Notification Prompt Banner */}
      {notificationPermission === 'default' && showPermissionBanner && (
        <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 border-b border-indigo-800/60 px-4 py-2.5 text-xs text-white flex items-center justify-between gap-4 z-40 shadow-lg">
          <div className="flex items-center gap-2.5">
            <BellRing className="w-4 h-4 text-amber-400 shrink-0 animate-bounce" />
            <span className="leading-snug">
              {lang === 'ar' 
                ? 'تفعيل إشعارات المتصفح الفورية لتنبيهك فورياً عند وقوع أي طارئ حرج (سرقة، سحب وقود، خروج من النطاق) حتى عند تصغير النافذة.'
                : 'Activez les notifications bureau pour être averti immédiatement en cas d\'incident critique (vol, franchissement de zone, siphonnage) même si l\'onglet est en arrière-plan.'}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={requestNotificationPermission}
              className="px-3.5 py-1.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 rounded-xl font-bold text-white shadow-md cursor-pointer transition-all hover:scale-[1.02] text-xs"
            >
              {lang === 'ar' ? 'تفعيل الإشعارات' : 'Activer les alertes'}
            </button>
            <button
              onClick={() => setShowPermissionBanner(false)}
              className="p-1 rounded-lg text-slate-400 hover:text-white transition-colors cursor-pointer"
              title="Fermer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Main Workspace Frame */}
      <div className="flex-1 flex overflow-hidden">
        {/* If Mobile App Tab is chosen */}
        {topNavMode === 'mobile' ? (
          <MobileAppView
            vehicles={vehicles}
            alerts={alerts}
            currentUser={currentUser}
            currentRole={currentUser.role}
            lang={lang}
            onToggleLang={() => setLang(lang === 'fr' ? 'ar' : 'fr')}
            onClose={() => setTopNavMode('portal')}
          />
        ) : topNavMode === 'simulator' ? (
          <div className="flex-1 overflow-y-auto">
            <TelematicsSimulator
              vehicles={vehicles}
              geofences={geofences}
              alerts={alerts}
              drivers={drivers}
              trackers={trackers}
              onInjectPacket={handleSimulatorPacket}
              onTriggerAlert={(alert) => pushNewAlert(alert)}
              onUpdateVehicle={(vehId, patch) => {
                setVehicles((prev) => prev.map((v) => v.id === vehId ? { ...v, ...patch } : v));
              }}
              onNavigateTab={(tab) => {
                setTopNavMode('portal');
                setActiveSidebarTab(tab);
              }}
              lang={lang}
            />
          </div>
        ) : topNavMode === 'api' ? (
          <div className="flex-1 overflow-y-auto">
            <ApiGatewayView lang={lang} />
          </div>
        ) : (
          /* Portal Mode (Web Admin & Fleet Portal) with Sidebar */
          <>
            {/* Left Collapsible Sidebar matching screenshot */}
            <Sidebar
              activeTab={activeSidebarTab}
              onTabChange={(tab) => {
                setActiveSidebarTab(tab);
                setReplayVehicleTrip(null);
              }}
              lang={lang}
              unreadAlertsCount={unreadAlerts.length}
              isCollapsed={isSidebarCollapsed}
              onToggleCollapse={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
            />

            {/* Central Viewport */}
            <main className="flex-1 flex flex-col overflow-hidden">
              {/* Trip Replay View */}
              {replayVehicleTrip ? (
                <TripReplayPlayer
                  trip={replayVehicleTrip.trip}
                  vehicle={replayVehicleTrip.vehicle}
                  onClose={() => setReplayVehicleTrip(null)}
                  lang={lang}
                />
              ) : activeSidebarTab === 'dashboard' ? (
                <DashboardView
                  vehicles={vehicles}
                  alerts={alerts}
                  drivers={drivers}
                  driverAwards={driverAwards}
                  currentUser={currentUser}
                  currentRole={currentUser.role}
                  lang={lang}
                  onNavigateTab={(tab) => {
                    setActiveSidebarTab(tab);
                    setReplayVehicleTrip(null);
                  }}
                  onSelectVehicleOnMap={(vehId) => {
                    setSelectedVehicleId(vehId);
                    setActiveSidebarTab('map');
                  }}
                  onAcknowledgeAlert={(alertId) => {
                    setAlerts((prev) => prev.map((a) => a.id === alertId ? { ...a, acknowledged: true } : a));
                    apiClient.acknowledgeAlert(alertId).catch((err) => {
                      console.error('Failed to acknowledge alert:', err);
                    });
                  }}
                  onAwardDriverOfMonth={handleAwardDriverOfMonth}
                />
              ) : activeSidebarTab === 'map' ? (
                /* Primary FLOTTEMAESTRO Live GPS Map & Hub */
                <LiveTrackingHub
                  vehicles={vehicles}
                  geofences={geofences}
                  selectedVehicleId={selectedVehicleId}
                  onSelectVehicle={(id) => setSelectedVehicleId(id)}
                  onOpenReplay={handleOpenReplay}
                  onAddVehicle={() => setIsAddVehicleOpen(true)}
                  onToggleImmobilizer={handleToggleImmobilizer}
                  onUpdateVehicleTelemetry={(vehId, patch) => {
                    setVehicles((prev) =>
                      prev.map((v) => (v.id === vehId ? { ...v, ...patch } : v))
                    );
                  }}
                  onTriggerDemoAlert={(alert) => pushNewAlert(alert)}
                  lang={lang}
                  simulationTick={simulationTick}
                />
              ) : activeSidebarTab === 'vehicles' ? (
                <div className="flex-1 overflow-y-auto">
                  <VehicleList
                    vehicles={vehicles}
                    allTrackers={trackers}
                    users={allUsers}
                    currentRole={currentUser.role}
                    lang={lang}
                    onSaveVehicle={handleSaveVehicle}
                    onDeleteVehicle={handleDeleteVehicle}
                    onBindTracker={(vehId, trId) => handleBindTracker(trId, vehId)}
                    onUnbindTracker={(vehId) => handleUnbindTracker(vehId, true)}
                    onViewOnMap={(vehId) => {
                      setSelectedVehicleId(vehId);
                      setActiveSidebarTab('map');
                    }}
                    onNavigateTrackers={() => setActiveSidebarTab('trackers')}
                  />
                </div>
              ) : activeSidebarTab === 'trips' ? (
                /* Trips & Replay default preview */
                <TripReplayPlayer
                  trip={mockTripReplay}
                  vehicle={vehicles[0]}
                  onClose={() => setActiveSidebarTab('map')}
                  lang={lang}
                />
              ) : activeSidebarTab === 'trackers' ? (
                <div className="flex-1 overflow-y-auto">
                  <TrackerList
                    trackers={trackers}
                    vehicles={vehicles}
                    currentRole={currentUser.role}
                    lang={lang}
                    onAddTracker={handleAddTracker}
                    onUpdateTracker={handleUpdateTracker}
                    onDeleteTracker={handleDeleteTracker}
                    onBindTracker={handleBindTracker}
                    onUnbindTracker={(trId) => handleUnbindTracker(trId, false)}
                    onNavigateVehicles={() => setActiveSidebarTab('vehicles')}
                  />
                </div>
              ) : activeSidebarTab === 'geofences' ? (
                <div className="flex-1 overflow-y-auto">
                  <GeofencesView
                    geofences={geofences}
                    vehicles={vehicles}
                    lang={lang}
                    onAddGeofence={(newZone) => {
                      setGeofences((prev) => [newZone, ...prev]);
                      apiClient.createGeofence(newZone).catch((err) => {
                        console.error('Failed to persist geofence:', err);
                      });
                      // Automatically check if any assigned vehicle is already outside/breaching the selected Moroccan city or region
                      const targetIds = newZone.assignedVehicleIds || [];
                      const assignedVehs = vehicles.filter((v) => targetIds.includes(v.id));
                      const firstBreaching = assignedVehs.find((v) => {
                        const res = evaluateGeofenceBreach(
                          v.latitude,
                          v.longitude,
                          newZone.shapeType || 'polygon',
                          newZone.center,
                          newZone.radiusMeters,
                          newZone.coordinates,
                          newZone.ruleType || 'must_stay_inside',
                          v.speedKmH,
                          newZone.speedLimitKmH,
                          newZone.multiPolygons
                        );
                        return res.isBreach;
                      });

                      if (firstBreaching) {
                        const isEntry = newZone.ruleType === 'forbidden_to_enter';
                        const areaLabel = newZone.city || newZone.name;
                        pushNewAlert({
                          id: `alt-geo-auto-${Date.now()}`,
                          type: isEntry ? 'geofence_entry' : 'geofence_exit',
                          severity: 'critical',
                          vehicleId: firstBreaching.id,
                          vehiclePlate: firstBreaching.plate,
                          title: isEntry
                            ? `INTRUSION VILLE/RÉGION INTERDITE : ${areaLabel}`
                            : `DÉPASSEMENT DE VILLE/RÉGION DÉTECTÉ : ${areaLabel}`,
                          titleAr: isEntry
                            ? `دخول مدينة/جهة محظورة: ${areaLabel}`
                            : `تجاوز حدود المدينة/الجهة المحددة: ${areaLabel}`,
                          message: isEntry
                            ? `Le véhicule ${firstBreaching.plate} circule dans la zone interdite (${areaLabel}).`
                            : `Le véhicule ${firstBreaching.plate} (${firstBreaching.currentLocationName}) est en dépassement hors de : ${areaLabel}.`,
                          messageAr: isEntry
                            ? `المركبة ${firstBreaching.plate} تتواجد داخل النطاق المحظور (${areaLabel}).`
                            : `المركبة ${firstBreaching.plate} تجاوزت حدود النطاق المسموح (${areaLabel}).`,
                          timestamp: "À l'instant",
                          latitude: firstBreaching.latitude,
                          longitude: firstBreaching.longitude,
                          acknowledged: false,
                          speed: firstBreaching.speedKmH,
                        });
                      }
                    }}
                    onUpdateGeofence={(updatedZone) => {
                      setGeofences((prev) => prev.map((z) => z.id === updatedZone.id ? updatedZone : z));
                      apiClient.updateGeofence(updatedZone).catch((err) => {
                        console.error('Failed to update geofence:', err);
                      });
                    }}
                    onDeleteGeofence={(id) => {
                      setGeofences((prev) => prev.filter((z) => z.id !== id));
                      apiClient.deleteGeofence(id).catch((err) => {
                        console.error('Failed to delete geofence:', err);
                      });
                    }}
                    onViewOnMap={(zoneId, vehId) => {
                      if (vehId) setSelectedVehicleId(vehId);
                      setActiveSidebarTab('map');
                    }}
                    onSimulateViolation={(zoneName, plate, reason) => {
                      const breachedVeh = vehicles.find((v) => v.plate === plate);
                      const isEntry = reason === 'entry';
                      const isSpeeding = reason === 'speeding';
                      const title = isEntry 
                        ? `Intrusion Ville/Région Interdite : ${zoneName}`
                        : isSpeeding
                        ? `Excès de Vitesse (${zoneName})`
                        : `Dépassement Ville/Région Non Autorisé : ${zoneName}`;
                      const titleAr = isEntry
                        ? `إنذار دخول مدينة/جهة محظورة: ${zoneName}`
                        : isSpeeding
                        ? `تجاوز السرعة داخل النطاق: ${zoneName}`
                        : `تجاوز ومغادرة المدينة/الجهة المحددة: ${zoneName}`;
                      const message = isEntry
                        ? `Le véhicule ${plate} a franchi les limites de la ville/région interdite (${zoneName}).`
                        : isSpeeding
                        ? `Le véhicule ${plate} dépasse la vitesse maximale autorisée dans ${zoneName}.`
                        : `Le véhicule assigné ${plate} a dépassé les frontières de la ville/région autorisée (${zoneName}).`;
                      const messageAr = isEntry
                        ? `المركبة ${plate} دخلت إلى المدينة/الجهة المحظورة (${zoneName}).`
                        : isSpeeding
                        ? `المركبة ${plate} تجاوزت السرعة المحددة داخل (${zoneName}).`
                        : `المركبة المخصصة ${plate} تجاوزت حدود المدينة/الجهة المسموح بها (${zoneName}).`;
                      
                      const breachAlert: AlertNotification = {
                        id: `alt-geo-${Date.now()}`,
                        type: isEntry ? 'geofence_entry' : 'geofence_exit',
                        severity: 'critical',
                        vehicleId: breachedVeh?.id || 'veh-1',
                        vehiclePlate: plate,
                        title,
                        titleAr,
                        message,
                        messageAr,
                        timestamp: "À l'instant",
                        latitude: breachedVeh?.latitude || 33.5950,
                        longitude: breachedVeh?.longitude || -7.6180,
                        acknowledged: false,
                      };
                      pushNewAlert(breachAlert);
                    }}
                  />
                </div>
              ) : activeSidebarTab === 'alerts' ? (
                <div className="flex-1 overflow-y-auto p-4 lg:p-6">
                  <AlertsPanel
                    alerts={alerts}
                    geofences={geofences}
                    alertRules={alertRules}
                    onSaveAlertRules={(rules) => {
                      setAlertRules(rules);
                      apiClient.saveAlertRules(rules).catch((err) => {
                        console.error('Failed to persist alert rules:', err);
                      });
                    }}
                    currentRole={currentUser.role}
                    lang={lang}
                    onAcknowledgeAlert={(id) => {
                      setAlerts((p) => p.map((a) => a.id === id ? { ...a, acknowledged: true } : a));
                      apiClient.acknowledgeAlert(id).catch((err) => {
                        console.error('Failed to acknowledge alert:', err);
                      });
                    }}
                    onViewVehicleOnMap={(vehId) => {
                      setSelectedVehicleId(vehId);
                      setActiveSidebarTab('map');
                    }}
                    notificationPermission={notificationPermission}
                    onRequestNotificationPermission={requestNotificationPermission}
                    onTriggerTestAlert={handleTriggerTestAlert}
                  />
                </div>
              ) : activeSidebarTab === 'reports' ? (
                <div className="flex-1 overflow-y-auto p-4 lg:p-6">
                  <ReportsView
                    vehicles={vehicles}
                    alerts={alerts}
                    drivers={drivers}
                    currentRole={currentUser.role}
                    lang={lang}
                  />
                </div>
              ) : activeSidebarTab === 'fuel' ? (
                <div className="flex-1 overflow-y-auto p-4 lg:p-6">
                  <FuelIntelligenceView
                    vehicles={vehicles}
                    refills={fuelRefills}
                    incidents={fuelIncidents}
                    onAddRefill={(refill) => {
                      setFuelRefills((prev) => [refill, ...prev]);
                      apiClient.addFuelRefill(refill).catch((err) => {
                        console.error('Failed to persist fuel refill:', err);
                      });
                    }}
                    onAddIncident={(incident) => {
                      setFuelIncidents((prev) => [incident, ...prev]);
                      apiClient.addFuelIncident(incident).catch((err) => {
                        console.error('Failed to persist fuel incident:', err);
                      });
                    }}
                    onResolveIncident={(id) => {
                      setFuelIncidents((prev) =>
                        prev.map((inc) => (inc.id === id ? { ...inc, status: 'investigated' } : inc))
                      );
                      apiClient.resolveFuelIncident(id).catch((err) => {
                        console.error('Failed to resolve fuel incident:', err);
                      });
                    }}
                    lang={lang}
                    onSimulateTheftAlert={(plate, drop) => {
                      const theftAlert: AlertNotification = {
                        id: `alt-theft-${Date.now()}`,
                        type: 'power_cut',
                        severity: 'critical',
                        vehicleId: vehicles.find((v) => v.plate === plate)?.id || 'veh-1',
                        vehiclePlate: plate,
                        title: `Siphonnage de carburant détecté (-${drop}L)`,
                        titleAr: `إنذار سحب وقود مفاجئ (-${drop} لتر)`,
                        message: `Baisse anormale de carburant relevée en arrêt sur ${plate}.`,
                        messageAr: `انخفاض مفاجئ في مستوى الوقود تم رصده أثناء التوقف.`,
                        timestamp: "À l'instant",
                        latitude: 33.5680,
                        longitude: -7.6180,
                        acknowledged: false,
                      };
                      pushNewAlert(theftAlert);
                    }}
                  />
                </div>
              ) : activeSidebarTab === 'eta' ? (
                <div className="flex-1 overflow-y-auto p-4 lg:p-6">
                  <LiveEtaSharingView
                    vehicles={vehicles}
                    lang={lang}
                  />
                </div>
              ) : activeSidebarTab === 'maintenance' ? (
                <div className="flex-1 overflow-y-auto p-4 lg:p-6">
                  <PredictiveMaintenanceView
                    vehicles={vehicles}
                    lang={lang}
                    onTriggerAlert={(alert) => pushNewAlert(alert)}
                  />
                </div>
              ) : activeSidebarTab === 'drivers' ? (
                <DriverManagementView
                  drivers={drivers}
                  vehicles={vehicles}
                  alerts={alerts}
                  lang={lang}
                  currentAward={currentMonthAward}
                  onAssignDriver={handleAssignDriver}
                  onAssignDriverVehicles={handleAssignDriverVehicles}
                  onAddDriver={handleAddDriver}
                  onUpdateDriver={handleUpdateDriver}
                />
              ) : activeSidebarTab === 'organization' ? (
                <div className="flex-1 overflow-y-auto p-4 lg:p-6">
                  <OrganizationProfileView lang={lang} />
                </div>
              ) : activeSidebarTab === 'users' ? (
                <div className="flex-1 overflow-y-auto p-4 lg:p-6">
                  <UsersPermissionsView
                    users={allUsers}
                    currentRole={currentUser.role}
                    lang={lang}
                    onAddUser={(u) => {
                      setAllUsers((prev) => [...prev, u]);
                      apiClient.createUser(u).catch((err) => {
                        console.error('Failed to create user on server:', err);
                      });
                    }}
                  />
                </div>
              ) : (
                /* Architecture / Documentation */
                <div className="flex-1 overflow-y-auto p-4 lg:p-6">
                  <ArchitectureViewer lang={lang === 'ar' ? 'ar' : 'fr'} />
                </div>
              )}
            </main>
          </>
        )}
      </div>

      {/* System Toast Feedback */}
      {systemToast && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl bg-slate-900 text-white border border-emerald-500/40 shadow-2xl text-xs font-bold">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{systemToast}</span>
        </div>
      )}

      {/* Add Vehicle Modal */}
      {isAddVehicleOpen && (
        <VehicleModal
          availableTrackers={trackers.filter((t) => !t.vehicleId)}
          fleetManagers={allUsers.filter((u) => u.role === 'manager')}
          onSave={handleAddVehicle}
          onClose={() => setIsAddVehicleOpen(false)}
          lang={lang}
        />
      )}

      {/* Preview Login Screen Modal */}
      {isLoginPreviewOpen && (
        <LoginPreviewModal
          users={allUsers}
          onClose={() => setIsLoginPreviewOpen(false)}
          onLogin={(u) => {
            if (u) setCurrentUser(u);
            setIsLoginPreviewOpen(false);
          }}
          lang={lang}
        />
      )}
    </div>
  );
}
