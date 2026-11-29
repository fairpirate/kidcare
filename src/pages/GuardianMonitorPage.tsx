import { AsyncStatus } from '../components/AsyncStatus';
import React, { useEffect, useRef, useState } from 'react';
import {
  IonPage,
  IonHeader,
  IonToolbar,
  IonTitle,
  IonContent,
  IonCard,
  IonCardHeader,
  IonCardTitle,
  IonCardSubtitle,
  IonCardContent,
  IonButton,
  IonIcon,
  IonSelect,
  IonSelectOption,
  IonToggle,
  IonBadge,
  IonText,
} from '@ionic/react';
import {
  videocamOutline,
  stopCircleOutline,
  warningOutline,
  volumeMediumOutline,
  checkmarkCircleOutline,
  informationCircleOutline,
} from 'ionicons/icons';
import { useAppStore } from '../store/useAppStore';
import { ChildSelectorBar } from '../components/ChildSelectorBar';
import { SafetyDisclaimerBanner } from '../components/SafetyDisclaimerBanner';
import { objectDetectionService } from '../services/ObjectDetectionService';
import { hazardDetectionService } from '../services/HazardDetectionService';
import { photoPrivacyService } from '../services/PhotoPrivacyService';
import { safetyAlertService } from '../services/SafetyAlertService';
import { soundEventService } from '../services/SoundEventService';
import { textToSpeechService } from '../services/TextToSpeechService';
import { SPEECH_PRIORITY } from '../services/AudioPriorityQueue';
import type { CameraPoint, CameraZone, DetectedObject } from '../types/domain';
import { doc, setDoc, updateDoc } from 'firebase/firestore';
import { getFirebaseDb } from '../config/firebase';

export const GuardianMonitorPage: React.FC = () => {
  const {
    children,
    selectedChildId,
    incidents,
    refreshIncidents,
    updateIncidentStatus,
    setMonitoringSession,
    consent,
    updateConsent,
  } = useAppStore();

  const child = children.find((c) => c.id === selectedChildId) || children[0];
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const overlayRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);

  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const [starting, setStarting] = useState(false);
  const [monitoringActive, setMonitoringActive] = useState(false);
  const [batterySaving, setBatterySaving] = useState(false);
  const [avgInferenceMs, setAvgInferenceMs] = useState(0);
  const [statusNote, setStatusNote] = useState<string>('Monitoring stopped. Press Start to activate camera.');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [trackedObjects, setTrackedObjects] = useState<DetectedObject[]>([]);
  const [zones, setZones] = useState<CameraZone[]>([
    {
      id: 'zone-restricted-1',
      name: 'Restricted Table / Counter Edge',
      type: 'restricted',
      points: [
        { x: 0.65, y: 0.05 },
        { x: 0.98, y: 0.05 },
        { x: 0.98, y: 0.45 },
        { x: 0.65, y: 0.45 },
      ],
    },
  ]);
  const [drawingPoints, setDrawingPoints] = useState<CameraPoint[]>([]);
  const [showCapabilities, setShowCapabilities] = useState(false);
  const [startingSound, setStartingSound] = useState(false);
  const [soundActive, setSoundActive] = useState(false);
  const zonesRef = useRef(zones);
  const consentRef = useRef(consent);
  const sessionPathRef = useRef<string | null>(null);
  const heartbeatRef = useRef<number | null>(null);
  const inferenceBusyRef = useRef(false);
  const monitoringGeneration = useRef(0);
  zonesRef.current = zones;
  consentRef.current = consent;
  useEffect(() => {
    if (streamRef.current) stopMonitoring(false);
  }, [selectedChildId]);

  const capabilities = hazardDetectionService.getCapabilityRegistry();

  useEffect(() => {
    if (typeof navigator !== 'undefined' && navigator.mediaDevices?.enumerateDevices) {
      void navigator.mediaDevices.enumerateDevices().then((list) => {
        const cams = list.filter((d) => d.kind === 'videoinput');
        setDevices(cams);
        if (cams[0] && !selectedDeviceId) setSelectedDeviceId(cams[0].deviceId);
      }).catch(() => setErrorMsg('Could not list cameras. Check browser permissions.'));
    }
    return () => {
      stopMonitoring(false);
      soundEventService.stop();
    };
  }, []);

  const drawOverlay = (objs: DetectedObject[]) => {
    const canvas = overlayRef.current;
    const video = videoRef.current;
    if (!canvas || !video) return;

    const w = video.videoWidth || 640;
    const h = video.videoHeight || 480;
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, w, h);

    // Draw restricted/supervised zones
    for (const zone of zonesRef.current) {
      if (zone.points.length < 3) continue;
      ctx.save();
      ctx.beginPath();
      zone.points.forEach((p, idx) => {
        if (idx === 0) ctx.moveTo(p.x * w, p.y * h);
        else ctx.lineTo(p.x * w, p.y * h);
      });
      ctx.closePath();
      ctx.fillStyle = zone.type === 'restricted' ? 'rgba(217, 67, 78, 0.16)' : 'rgba(59, 155, 119, 0.16)';
      ctx.fill();
      ctx.strokeStyle = zone.type === 'restricted' ? '#d9434e' : '#3b9b77';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }

    // Draw in-progress polygon points
    if (drawingPoints.length > 0) {
      ctx.save();
      ctx.fillStyle = '#d9822b';
      for (const p of drawingPoints) {
        ctx.beginPath();
        ctx.arc(p.x * w, p.y * h, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Draw detected bounding boxes
    for (const obj of objs) {
      const bx = obj.box.x * w;
      const by = obj.box.y * h;
      const bw = obj.box.width * w;
      const bh = obj.box.height * h;

      ctx.strokeStyle = obj.inRestrictedZone || obj.label === 'knife' || obj.label === 'scissors' ? '#d9434e' : '#4c86c6';
      ctx.lineWidth = 3;
      ctx.strokeRect(bx, by, bw, bh);

      const label = `${obj.label} ${Math.round(obj.confidence * 100)}%`;
      ctx.fillStyle = ctx.strokeStyle;
      ctx.fillRect(bx, Math.max(0, by - 20), Math.max(100, label.length * 7), 20);
      ctx.fillStyle = '#ffffff';
      ctx.font = '600 12px sans-serif';
      ctx.fillText(label, bx + 4, Math.max(14, by - 5));
    }
  };

  const startMonitoring = async () => {
    if (!child) return;
    setErrorMsg(null);

    if (!navigator.mediaDevices?.getUserMedia) {
      setErrorMsg('Camera API is unavailable in this browser.');
      return;
    }

    if (starting) return;
    setStarting(true);
    const generation = ++monitoringGeneration.current;
    try {
      updateConsent({ cameraMonitoring: true });
      const stream = await navigator.mediaDevices.getUserMedia({
        video: selectedDeviceId ? { deviceId: { exact: selectedDeviceId } } : { facingMode: 'environment' },
        audio: false,
      });

      if (generation !== monitoringGeneration.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      stream.getVideoTracks()[0]?.addEventListener('ended', () => {
        stopMonitoring(true, 'Camera disconnected or stream ended.');
      });

      setMonitoringActive(true);
      setStatusNote('Loading local MediaPipe EfficientDet-Lite0 model...');

      const session = {
        id: `mon_${Date.now()}`,
        familyId: child.familyId,
        childId: child.id,
        deviceId: 'local-browser-cam',
        deviceLabel: 'Supervised Camera',
        role: 'camera_device' as const,
        status: 'active' as const,
        cameraLabel: devices.find((d) => d.deviceId === selectedDeviceId)?.label || 'Primary Camera',
        batterySavingMode: batterySaving,
        fps: batterySaving ? 1 : 2,
        avgInferenceMs: 0,
        startedAt: new Date().toISOString(),
        lastHeartbeatAt: new Date().toISOString(),
      };
      setMonitoringSession(session);

      // ── Persist session to Firestore for multi-device visibility ────────
      const db = child.familyId.startsWith('demo-') ? null : getFirebaseDb();
      if (db) {
        const sessionDocPath = `families/${child.familyId}/monitoringSessions/${session.id}`;
        sessionPathRef.current = sessionDocPath;
        const deviceLabel = navigator.userAgent.includes('Mobile') ? 'Mobile Browser' : 'Desktop Browser';
        setDoc(doc(db, sessionDocPath), {
          ...session,
          deviceLabel,
          startedBy: (session as unknown as Record<string, unknown>).startedBy || 'Parent',
          incidentCount: 0,
        }, { merge: true }).catch(console.warn);

        // Heartbeat every 30 seconds
        const heartbeatInterval = window.setInterval(() => {
          updateDoc(doc(db, sessionDocPath), {
            lastHeartbeatAt: new Date().toISOString(),
          }).catch(console.warn);
        }, 30000);
        // Store on window to clear later (simple approach)
        heartbeatRef.current = heartbeatInterval;
      }
      // ───────────────────────────────────────────────────────────────────

      await objectDetectionService.initialize('VIDEO');
      if (generation !== monitoringGeneration.current) return;
      setStatusNote('Local vision active. Running adaptive frame analysis.');

      const intervalMs = batterySaving ? 1400 : 650;
      timerRef.current = window.setInterval(async () => {
        if (inferenceBusyRef.current) return;
        inferenceBusyRef.current = true;
        try {
        const video = videoRef.current;
        if (!video || video.readyState < 2) return;

        const qualityCanvas = document.createElement('canvas');
        qualityCanvas.width = 64;
        qualityCanvas.height = 64;
        const qCtx = qualityCanvas.getContext('2d');
        if (qCtx) qCtx.drawImage(video, 0, 0, 64, 64);
        const quality = objectDetectionService.validateFrameQuality(qualityCanvas);

        if (!quality.ok) {
          setStatusNote(
            quality.reason === 'too_dark'
              ? 'Warning: Camera view is too dark for reliable local detection.'
              : 'Warning: Camera appears obstructed or uniform.'
          );
          return;
        }

        const t0 = performance.now();
        const raw = await objectDetectionService.detectVideoFrame(video, t0);
        if (generation !== monitoringGeneration.current) return;
        const elapsed = Math.round(performance.now() - t0);
        setAvgInferenceMs(elapsed);
        setStatusNote(`Local detection active · ${elapsed} ms/frame · ${raw.length} objects`);

        const { trackedObjects: tracked, hazards } = hazardDetectionService.evaluateDetections(raw, zonesRef.current);
        setTrackedObjects(tracked);
        drawOverlay(tracked);

        if (hazards.length > 0) {
          const topHazard = hazards[0];
          let annotatedUrl: string | undefined;
          let rawUrl: string | undefined;

          if (consentRef.current.incidentPhotoCapture) {
            const imgs = photoPrivacyService.createAnnotatedIncidentImage(
              video,
              tracked.map((t) => ({ label: t.label, confidence: t.confidence, box: t.box })),
              { blurPersonRegions: child.safetyPreferences.faceBlurBeforeUpload }
            );
            rawUrl = imgs.rawDataUrl;
            annotatedUrl = imgs.annotatedDataUrl;
          }

          const res = await safetyAlertService.triggerAlert({
            familyId: child.familyId,
            childId: child.id,
            category: topHazard.category,
            alertLevel: topHazard.alertLevel,
            confidence: topHazard.detectedObject.confidence,
            cameraLabel: session.cameraLabel,
            roomLabel: 'Supervised Area',
            detectionSource: 'mediapipe_efficientdet_local',
            explanation: topHazard.explanation,
            suggestedInspection: topHazard.suggestedInspection,
            localImageDataUrl: rawUrl,
            annotatedImageDataUrl: annotatedUrl,
          });
          if (res.created) refreshIncidents();
        }
        } catch (error) {
          stopMonitoring(true, error instanceof Error ? error.message : 'Local vision failed.');
        } finally { inferenceBusyRef.current = false; }
      }, intervalMs);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Camera permission denied or unavailable.';
      setErrorMsg(msg);
      if (generation === monitoringGeneration.current) stopMonitoring(true, msg);
    } finally { setStarting(false); }
  };

  const stopMonitoring = (unexpected: boolean, reason?: string) => {
    if (timerRef.current !== null) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setMonitoringActive(false);
    setMonitoringSession(null);
    monitoringGeneration.current++;
    if (heartbeatRef.current !== null) clearInterval(heartbeatRef.current);
    heartbeatRef.current = null;
    const path = sessionPathRef.current;
    sessionPathRef.current = null;
    if (path) {
      const db = getFirebaseDb();
      if (db) void updateDoc(doc(db, path), { status: 'ended', lastHeartbeatAt: new Date().toISOString() }).catch(console.warn);
    }

    if (unexpected) {
      const msg = reason || 'Camera monitoring has stopped. Please check your device.';
      setStatusNote(msg);
      textToSpeechService.speak(
        'Camera monitoring has stopped. Please check your device.',
        SPEECH_PRIORITY.MONITORING_FAILURE
      );
    } else {
      setStatusNote('Monitoring stopped by caregiver.');
    }
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    const next = [...drawingPoints, { x, y }];
    setDrawingPoints(next);
    drawOverlay(trackedObjects);
  };

  const saveDrawnRestrictedZone = () => {
    if (drawingPoints.length < 3) return;
    setZones((prev) => [
      ...prev,
      {
        id: `zone_${Date.now()}`,
        name: `Custom Restricted Zone ${prev.length + 1}`,
        type: 'restricted',
        points: drawingPoints,
      },
    ]);
    setDrawingPoints([]);
  };

  const handleToggleSoundMonitor = async () => {
    if (soundActive) {
      soundEventService.stop();
      setSoundActive(false);
      return;
    }
    if (startingSound) return;
    setStartingSound(true);
    try {
    const ok = await soundEventService.start(
      (rms) => {
        if (!child) return;
        void safetyAlertService
          .triggerAlert({
            familyId: child.familyId,
            childId: child.id,
            category: 'sudden_loud_noise',
            alertLevel: 'NOTICE',
            cameraLabel: 'Local Microphone',
            roomLabel: 'Supervised Area',
            detectionSource: 'sound_local',
            explanation: `Sudden loud sound spike detected locally (level ${rms}). No audio was recorded.`,
            suggestedInspection: 'Check on your child and surroundings.',
          })
          .then((r) => r.created && refreshIncidents());
      },
      (err) => setErrorMsg(err)
    );
    setSoundActive(ok);
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Could not start sound monitoring.');
    } finally { setStartingSound(false); }
  };

  const childIncidents = child ? incidents.filter((i) => i.childId === child.id) : [];

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar>
          <IonTitle>KidsCare Guardian</IonTitle>
        </IonToolbar>
      </IonHeader>

      <IonContent>
        <ChildSelectorBar />

        <div className="ion-padding" style={{ maxWidth: '1040px', margin: '0 auto' }}>
          <SafetyDisclaimerBanner compact />

          <IonCard className="kc-card" style={{ marginTop: '12px' }}>
            <IonCardHeader>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                <div>
                  <IonCardTitle>Supervised Camera Monitoring</IonCardTitle>
                  <IonCardSubtitle>{statusNote}</IonCardSubtitle>
                </div>
                {monitoringActive ? (
                  <IonBadge color="danger">
                    <span className="kc-recording-dot" style={{ marginRight: '6px' }} />
                    CAMERA ACTIVE ({avgInferenceMs} ms)
                  </IonBadge>
                ) : (
                  <IonBadge color="medium">Camera Off</IonBadge>
                )}
              </div>
            </IonCardHeader>
            <IonCardContent>
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center', marginBottom: '12px' }}>
                {devices.length > 0 && (
                  <IonSelect
                    aria-label="Select Camera"
                    value={selectedDeviceId}
                    interface="popover"
                    onIonChange={(e) => setSelectedDeviceId(String(e.detail.value))}
                    style={{ maxWidth: '220px', border: '1px solid var(--kc-border)', borderRadius: '10px', padding: '0 8px' }}
                  >
                    {devices.map((d, i) => (
                      <IonSelectOption key={d.deviceId || i} value={d.deviceId}>
                        {d.label || `Camera ${i + 1}`}
                      </IonSelectOption>
                    ))}
                  </IonSelect>
                )}

                {!monitoringActive ? (
                  <IonButton color="primary" disabled={starting} onClick={startMonitoring}>
                    <IonIcon icon={videocamOutline} slot="start" />
                    {starting ? 'Starting Camera…' : 'Start Monitoring'}
                  </IonButton>
                ) : (
                  <IonButton color="danger" onClick={() => stopMonitoring(false)}>
                    <IonIcon icon={stopCircleOutline} slot="start" />
                    Stop Monitoring
                  </IonButton>
                )}

                <IonButton
                  fill={soundActive ? 'solid' : 'outline'}
                  color={soundActive ? 'warning' : 'secondary'}
                  disabled={startingSound}
                  onClick={handleToggleSoundMonitor}
                >
                  <IonIcon icon={volumeMediumOutline} slot="start" />
                  {soundActive ? 'Sound Monitor Active' : 'Start Sound-Spike Monitor'}
                </IonButton>

                <IonToggle
                  checked={batterySaving}
                  onIonChange={(e) => setBatterySaving(e.detail.checked)}
                >
                  Battery-Saving FPS
                </IonToggle>
              </div>

              {startingSound && <AsyncStatus message="Starting local sound monitoring. Allow microphone access when prompted…" />}
              {starting && <AsyncStatus message="Starting your camera and loading local detection…" />}
              {errorMsg && (
                <IonText color="danger">
                  <p>{errorMsg}</p>
                </IonText>
              )}

              {/* Live Video + Detection & Zone Canvas */}
              <div
                style={{
                  position: 'relative',
                  width: '100%',
                  maxWidth: '720px',
                  aspectRatio: '4 / 3',
                  background: '#0f172a',
                  borderRadius: '14px',
                  overflow: 'hidden',
                  margin: '0 auto 12px',
                }}
              >
                <video
                  ref={videoRef}
                  muted
                  playsInline
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
                <canvas
                  ref={overlayRef}
                  onClick={handleCanvasClick}
                  style={{
                    position: 'absolute',
                    inset: 0,
                    width: '100%',
                    height: '100%',
                    cursor: 'crosshair',
                  }}
                />
              </div>

              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'center' }}>
                <IonButton size="small" fill="outline" disabled={drawingPoints.length < 3} onClick={saveDrawnRestrictedZone}>
                  Save Drawn Restricted Zone ({drawingPoints.length} pts)
                </IonButton>
                <IonButton size="small" fill="clear" onClick={() => setDrawingPoints([])}>
                  Clear Points
                </IonButton>
                <IonButton size="small" fill="clear" onClick={() => setShowCapabilities(!showCapabilities)}>
                  <IonIcon icon={informationCircleOutline} slot="start" />
                  {showCapabilities ? 'Hide Model Capability Registry' : 'View Model Capability Registry'}
                </IonButton>
              </div>
            </IonCardContent>
          </IonCard>

          {showCapabilities && (
            <IonCard className="kc-card">
              <IonCardHeader>
                <IonCardTitle>Hazard Detection Capability Registry (Honest Scope)</IonCardTitle>
                <IonCardSubtitle>
                  Local model: MediaPipe EfficientDet-Lite0 (COCO-80). Unsupported hazards are never faked.
                </IonCardSubtitle>
              </IonCardHeader>
              <IonCardContent>
                {capabilities.map((cap) => (
                  <div
                    key={cap.category}
                    style={{
                      padding: '8px 0',
                      borderBottom: '1px solid var(--kc-border)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      gap: '12px',
                      flexWrap: 'wrap',
                    }}
                  >
                    <div>
                      <strong>{cap.category.replace(/_/g, ' ')}</strong>
                      <div style={{ fontSize: '0.8rem', color: 'var(--kc-text-secondary)' }}>
                        {cap.limitations}
                      </div>
                    </div>
                    <IonBadge
                      color={
                        cap.supportLevel === 'supported'
                          ? 'success'
                          : cap.supportLevel === 'experimental'
                          ? 'warning'
                          : 'medium'
                      }
                    >
                      {cap.supportLevel}
                    </IonBadge>
                  </div>
                ))}
              </IonCardContent>
            </IonCard>
          )}

          {/* Safety Incident Timeline */}
          <IonCard className="kc-card">
            <IonCardHeader>
              <IonCardTitle>Safety Incident Timeline</IonCardTitle>
            </IonCardHeader>
            <IonCardContent>
              {childIncidents.length === 0 ? (
                <p style={{ color: 'var(--kc-text-secondary)' }}>No safety incidents logged.</p>
              ) : (
                childIncidents.map((inc) => (
                  <div
                    key={inc.id}
                    style={{
                      border: '1px solid var(--kc-border)',
                      borderRadius: '12px',
                      padding: '12px',
                      marginBottom: '10px',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                      <div>
                        <IonBadge color={inc.alertLevel === 'URGENT' ? 'danger' : 'warning'} style={{ marginRight: '8px' }}>
                          {inc.alertLevel}
                        </IonBadge>
                        <strong>{inc.category.replace(/_/g, ' ')}</strong>
                      </div>
                      <IonBadge color={inc.status === 'open' ? 'danger' : 'success'}>{inc.status}</IonBadge>
                    </div>
                    <p style={{ margin: '6px 0', fontSize: '0.88rem' }}>{inc.explanation}</p>
                    <p style={{ margin: '0 0 8px', fontSize: '0.8rem', color: 'var(--kc-text-secondary)' }}>
                      {inc.suggestedInspection} · {new Date(inc.detectedAt).toLocaleString()}
                    </p>
                    {inc.annotatedImageDataUrl && (
                      <img
                        src={inc.annotatedImageDataUrl}
                        alt="Annotated safety incident"
                        style={{ maxWidth: '280px', borderRadius: '10px', marginBottom: '8px', display: 'block' }}
                      />
                    )}
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      <IonButton size="small" fill="outline" onClick={() => updateIncidentStatus(inc.id, 'acknowledged')}>
                        Acknowledge
                      </IonButton>
                      <IonButton size="small" fill="outline" color="success" onClick={() => updateIncidentStatus(inc.id, 'resolved')}>
                        <IonIcon icon={checkmarkCircleOutline} slot="start" />
                        Resolve
                      </IonButton>
                      <IonButton size="small" fill="clear" color="medium" onClick={() => updateIncidentStatus(inc.id, 'false_positive')}>
                        <IonIcon icon={warningOutline} slot="start" />
                        False Positive
                      </IonButton>
                    </div>
                  </div>
                ))
              )}
            </IonCardContent>
          </IonCard>
        </div>
      </IonContent>
    </IonPage>
  );
};
