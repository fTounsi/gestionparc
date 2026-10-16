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
  GeofenceZone, 
  TripHistory, 
  User, 
  Driver,
  ActiveSidebarTab,
  TopNavMode
} from './types/fleet';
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
import { Sparkles, BellRing, X } from 'lucide-react';

export default function App() {
  const [lang, setLang] = useState<Language>('fr'); // 'fr' matches French as primary language with Arabic toggle
  const [currentUser, setCurrentUser] = useState<User>(mockUsers[0]); // Karim Bennani
  const [allUsers, setAllUsers] = useState<User[]>(mockUsers);
  const [vehicles, setVehicles] = useState<Vehicle[]>(mockVehicles);
  const [trackers, setTrackers] = useState<Tracker[]>(mockTrackers);
  const [geofences, setGeofences] = useState<GeofenceZone[]>(mockGeofences);
  const [alerts, setAlerts] = useState<AlertNotification[]>(mockAlerts);
  const [drivers, setDrivers] = useState<Driver[]>(mockDrivers);
  
  // Navigation State
  const [topNavMode, setTopNavMode] = useState<TopNavMode>('portal');
  const [activeSidebarTab, setActiveSidebarTab] = useState<ActiveSidebarTab>('dashboard');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  
  // Selection and Modal State
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>('veh-1');
  const [isAddVehicleOpen, setIsAddVehicleOpen] = useState(false);
  const [isLoginPreviewOpen, setIsLoginPreviewOpen] = useState(false);
  const [isDemoModalOpen, setIsDemoModalOpen] = useState(false);
  const [replayVehicleTrip, setReplayVehicleTrip] = useState<{ trip: TripHistory; vehicle: Vehicle } | null>(null);
  const [simulationTick, setSimulationTick] = useState(0);

  // Browser Notifications API State
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission>('default');
  const [showPermissionBanner, setShowPermissionBanner] = useState<boolean>(true);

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
                tag: 'trakmaroc-notif-enabled',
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
            body: `${body}\nVéhicule: ${alert.vehiclePlate} • TrakMaroc GPS`,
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
    setAlerts((prev) => [newAlert, ...prev]);
    if (newAlert.severity === 'critical') {
      triggerBrowserNotification(newAlert);
    }
  };

  // Driver Assignment and Management Handlers
  const handleAssignDriver = (driverId: string, vehicleId?: string) => {
    const targetDriver = drivers.find((d) => d.id === driverId);
    if (!targetDriver) return;

    // 1. Update drivers collection
    setDrivers((prev) =>
      prev.map((d) => {
        if (d.id === driverId) {
          return { ...d, assignedVehicleId: vehicleId };
        }
        if (vehicleId && d.assignedVehicleId === vehicleId) {
          return { ...d, assignedVehicleId: undefined };
        }
        return d;
      })
    );

    // 2. Update vehicles collection
    setVehicles((prev) =>
      prev.map((v) => {
        if (v.id === vehicleId) {
          return {
            ...v,
            assignedDriver: {
              name: targetDriver.name,
              cin: targetDriver.cin,
              phone: targetDriver.phone,
            },
          };
        }
        if (v.assignedDriver?.cin === targetDriver.cin) {
          return {
            ...v,
            assignedDriver: undefined,
          };
        }
        return v;
      })
    );
  };

  const handleAddDriver = (newDriver: Driver) => {
    setDrivers((prev) => [newDriver, ...prev]);
  };

  const handleUpdateDriver = (updatedDriver: Driver) => {
    setDrivers((prev) => prev.map((d) => (d.id === updatedDriver.id ? updatedDriver : d)));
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
          if (willBeCut) {
            const cutAlert: AlertNotification = {
              id: `alt-cut-${Date.now()}`,
              type: 'power_cut',
              severity: 'critical',
              vehicleId: v.id,
              vehiclePlate: v.plate,
              title: `COUPURE MOTEUR EXÉCUTÉE : Relais Activé (${v.plate})`,
              titleAr: `تم تفعيل قاطع المحرك عن بعد: ${v.plate}`,
              message: `Commande de télé-coupure relais transmise au boîtier télématique. Moteur immobilisé.`,
              messageAr: `تم إرسال أمر التوقيف الإجباري للمحرك عبر المرحل بنجاح إلى جهاز التتبع.`,
              timestamp: "À l'instant",
              latitude: v.latitude,
              longitude: v.longitude,
              acknowledged: false,
            };
            setTimeout(() => pushNewAlert(cutAlert), 50);
          }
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
  };

  const handleAddVehicle = (vehicleData: Partial<Vehicle>) => {
    const newV: Vehicle = {
      id: `veh-${Date.now()}`,
      plate: vehicleData.plate || '00000 | أ | 1',
      plateCode: vehicleData.plateCode || '99999-A-1',
      brand: vehicleData.brand || 'Volvo',
      model: vehicleData.model || 'FH16',
      year: vehicleData.year || 2023,
      type: vehicleData.type || 'truck',
      department: vehicleData.department || 'Direction Flotte Poids Lourds',
      fleetGroup: 'Flotte Entreprise',
      status: 'active',
      assignedManagerId: currentUser.id,
      assignedViewerIds: [],
      assignedDriver: vehicleData.assignedDriver,
      fuelLevelPct: 85,
      speedKmH: 65,
      latitude: 33.5731,
      longitude: -7.5898,
      headingDeg: 45,
      lastUpdate: 'Just now',
      odometerKm: 95000,
      todayDistanceKm: 120,
      ignition: true,
      batteryLevelPct: 98,
      batteryVoltage: 24.2,
      currentLocationName: 'Casablanca Port Terminal',
      immobilizerActive: false,
      ecoScore: 92,
      trackerId: vehicleData.trackerId,
    };

    setVehicles((prev) => [newV, ...prev]);
    setIsAddVehicleOpen(false);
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
    setVehicles((prev) =>
      prev.map((v) => {
        if (v.id === vehicleId) {
          const newSpeed = Math.max(0, Math.min(130, v.speedKmH + speedDelta));
          const newFuel = Math.max(5, Math.min(100, v.fuelLevelPct + fuelDelta));
          return {
            ...v,
            speedKmH: newSpeed,
            fuelLevelPct: newFuel,
            status: newSpeed > 5 ? 'active' : v.ignition ? 'idle' : 'stopped',
            lastUpdate: 'Just now',
          };
        }
        return v;
      })
    );
  };

  const unreadAlerts = alerts.filter((a) => !a.acknowledged);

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

  return (
    <div className={`min-h-screen flex flex-col font-sans selection:bg-emerald-500 selection:text-white ${
      darkMode ? 'dark bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'
    } transition-colors`}>
      {/* Dual Row Top Header matching screenshot */}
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
        onSelectUser={(u) => setCurrentUser(u)}
        isSidebarCollapsed={isSidebarCollapsed}
        onToggleSidebar={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
        unreadAlertsCount={unreadAlerts.length}
        onOpenAlerts={() => {
          setTopNavMode('portal');
          setActiveSidebarTab('alerts');
        }}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode(!darkMode)}
        onOpenDemoScenarios={() => setIsDemoModalOpen(true)}
        notificationPermission={notificationPermission}
        onRequestNotificationPermission={requestNotificationPermission}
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
                  }}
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
                  lang={lang}
                  simulationTick={simulationTick}
                />
              ) : activeSidebarTab === 'trips' ? (
                /* Trips & Replay default preview */
                <TripReplayPlayer
                  trip={mockTripReplay}
                  vehicle={vehicles[0]}
                  onClose={() => setActiveSidebarTab('map')}
                  lang={lang}
                />
              ) : activeSidebarTab === 'trackers' ? (
                <div className="flex-1 overflow-y-auto p-4 lg:p-6">
                  <TrackerList
                    trackers={trackers}
                    vehicles={vehicles}
                    currentRole={currentUser.role}
                    lang={lang}
                    onAddTracker={(tr) => setTrackers((p) => [{ ...tr, id: `tr-${Date.now()}` }, ...p])}
                    onBindTracker={(trId, vehId) => {
                      setVehicles((prev) => prev.map((v) => v.id === vehId ? { ...v, trackerId: trId } : v));
                      setTrackers((prev) => prev.map((t) => t.id === trId ? { ...t, vehicleId: vehId } : t));
                    }}
                    onUnbindTracker={(trId) => {
                      setTrackers((prev) => prev.map((t) => t.id === trId ? { ...t, vehicleId: undefined } : t));
                    }}
                  />
                </div>
              ) : activeSidebarTab === 'geofences' ? (
                <div className="flex-1 overflow-y-auto">
                  <GeofencesView
                    geofences={geofences}
                    vehicles={vehicles}
                    lang={lang}
                    onAddGeofence={(newZone) => setGeofences((prev) => [newZone, ...prev])}
                    onUpdateGeofence={(updatedZone) => setGeofences((prev) => prev.map((z) => z.id === updatedZone.id ? updatedZone : z))}
                    onDeleteGeofence={(id) => setGeofences((prev) => prev.filter((z) => z.id !== id))}
                    onViewOnMap={(zoneId, vehId) => {
                      if (vehId) setSelectedVehicleId(vehId);
                      setActiveSidebarTab('map');
                    }}
                    onSimulateViolation={(zoneName, plate, reason) => {
                      const breachedVeh = vehicles.find((v) => v.plate === plate);
                      const isEntry = reason === 'entry';
                      const isSpeeding = reason === 'speeding';
                      const title = isEntry 
                        ? `Alerte Zone Interdite : ${zoneName}`
                        : isSpeeding
                        ? `Excès de Vitesse en Zone : ${zoneName}`
                        : `Sortie de Périmètre Non Autorisée : ${zoneName}`;
                      const titleAr = isEntry
                        ? `إنذار منطقة محظورة: ${zoneName}`
                        : isSpeeding
                        ? `تجاوز السرعة داخل النطاق: ${zoneName}`
                        : `خروج غير مصرح به من النطاق: ${zoneName}`;
                      const message = isEntry
                        ? `Le véhicule ${plate} a pénétré dans une zone d'exclusion non autorisée.`
                        : isSpeeding
                        ? `Le véhicule ${plate} dépasse la vitesse sectorielle autorisée (88 km/h > seuil).`
                        : `Le véhicule assigné ${plate} a franchi la limite extérieure du périmètre surveillé.`;
                      const messageAr = isEntry
                        ? `المركبة ${plate} دخلت إلى منطقة محظورة بدون تصريح.`
                        : isSpeeding
                        ? `المركبة ${plate} تجاوزت السرعة المحددة داخل هذا النطاق.`
                        : `المركبة المخصصة ${plate} تجاوزت حدود النطاق الجغرافي الخارجي.`;
                      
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
                    currentRole={currentUser.role}
                    lang={lang}
                    onAcknowledgeAlert={(id) =>
                      setAlerts((p) => p.map((a) => a.id === id ? { ...a, acknowledged: true } : a))
                    }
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
                    currentRole={currentUser.role}
                    lang={lang}
                  />
                </div>
              ) : activeSidebarTab === 'fuel' ? (
                <div className="flex-1 overflow-y-auto p-4 lg:p-6">
                  <FuelIntelligenceView
                    vehicles={vehicles}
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
                  lang={lang}
                  onAssignDriver={handleAssignDriver}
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
                    onAddUser={(u) => setAllUsers((prev) => [...prev, u])}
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

      {/* Floating Demo Scenarios Launcher */}
      <button
        onClick={() => setIsDemoModalOpen(true)}
        className="fixed bottom-6 end-6 z-40 flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-amber-500 to-emerald-600 hover:from-amber-400 hover:to-emerald-500 text-white font-bold text-xs shadow-2xl shadow-emerald-950/60 border border-white/20 transition-all hover:scale-105 active:scale-95 cursor-pointer group"
        title="Ouvrir les scénarios de démonstration pour le client"
      >
        <Sparkles className="w-4 h-4 text-amber-200 animate-spin" />
        <span className="tracking-wide">
          {lang === 'ar' ? 'عرض حي للعميل (Scénarios)' : 'Scénarios Démo Client'}
        </span>
      </button>

      {/* Client Demo Scenarios Modal */}
      <ClientDemoModal
        isOpen={isDemoModalOpen}
        onClose={() => setIsDemoModalOpen(false)}
        lang={lang}
        onRunScenario={handleRunDemoScenario}
        onOpenSimulator={() => setTopNavMode('simulator')}
      />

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
          onClose={() => setIsLoginPreviewOpen(false)}
          onLogin={() => setIsLoginPreviewOpen(false)}
          lang={lang}
        />
      )}
    </div>
  );
}
