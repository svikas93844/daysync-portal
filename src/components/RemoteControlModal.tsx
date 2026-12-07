import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Clipboard,
  Download,
  Eye,
  FileUp,
  History,
  Keyboard,
  Lock,
  Mail,
  Maximize2,
  Monitor,
  MousePointer,
  Power,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Terminal,
  Wifi,
  X,
} from 'lucide-react';
import type {
  AuthUser,
  RemoteAuditLog,
  RemotePermissions,
  RemoteSession,
  RemoteStepUpStatusResponse,
} from '../../shared/types';
import { api } from '../lib/api';

interface RemoteControlModalProps {
  open: boolean;
  user: AuthUser;
  onClose: () => void;
}

const DEFAULT_PERMS: RemotePermissions = {
  keyboardInput: true,
  mouseControl: true,
  clipboardSync: true,
  fileTransfer: true,
  screenOnly: false,
};

const PERMISSION_OPTIONS = [
  { key: 'screenOnly', label: 'Screen-Only', icon: Eye },
  { key: 'mouseControl', label: 'Mouse Control', icon: MousePointer },
  { key: 'keyboardInput', label: 'Keyboard Input', icon: Keyboard },
  { key: 'clipboardSync', label: 'Clipboard Sync', icon: Clipboard },
  { key: 'fileTransfer', label: 'File Transfer', icon: FileUp },
] as const;

export function RemoteControlModal({ open, user, onClose }: RemoteControlModalProps) {
  const isEditor = user.role === 'editor';
  // Step-Up 2FA Gate
  const [stepUp, setStepUp] = useState<RemoteStepUpStatusResponse | null>(null);
  const [checkingStepUp, setCheckingStepUp] = useState(false);
  const [authMethod, setAuthMethod] = useState<'totp' | 'gmail'>('totp');
  const [otpCode, setOtpCode] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authErr, setAuthErr] = useState('');
  const [gmailSentMsg, setGmailSentMsg] = useState('');
  const [gmailCooldown, setGmailCooldown] = useState(0);
  const [gmailExpiresIn, setGmailExpiresIn] = useState(0);

  // Hub Tabs & Editor Preset Permissions
  const [tab, setTab] = useState<'host' | 'connect' | 'audit'>(() =>
    user.role === 'editor' ? 'host' : 'connect'
  );
  const [presetPerms, setPresetPerms] = useState<RemotePermissions>(DEFAULT_PERMS);
  const [sessions, setSessions] = useState<RemoteSession[]>([]);
  const [auditLogs, setAuditLogs] = useState<RemoteAuditLog[]>([]);
  const [hubError, setHubError] = useState('');
  const [hubNotice, setHubNotice] = useState('');

  // Windows Companion (127.0.0.1:9876)
  const [companionToken, setCompanionToken] = useState('');
  const [companionConnected, setCompanionConnected] = useState(false);
  const [hostCompanionLinked, setHostCompanionLinked] = useState(false);
  const [companionMsg, setCompanionMsg] = useState('');
  const companionWsRef = useRef<WebSocket | null>(null);
  const companionConnectedRef = useRef(false);

  // Active WebRTC Session (either Host or Controller)
  const [activeMode, setActiveMode] = useState<'idle' | 'host' | 'controller'>('idle');
  const [activeSession, setActiveSession] = useState<RemoteSession | null>(null);
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [rtcState, setRtcState] = useState<string>('disconnected');
  const [transportMode, setTransportMode] = useState<'webrtc' | 'relay'>('webrtc');
  const [relayFrameUrl, setRelayFrameUrl] = useState<string | null>(null);
  const [remoteCursor, setRemoteCursor] = useState<{ x: number; y: number } | null>(null);
  const [clipboardText, setClipboardText] = useState('');
  const [receivedFiles, setReceivedFiles] = useState<Array<{ name: string; url: string }>>([]);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const dcRef = useRef<RTCDataChannel | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const hostVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteStageRef = useRef<HTMLDivElement | null>(null);
  const pollTimerRef = useRef<number | null>(null);
  const relayTimerRef = useRef<number | null>(null);
  const relayWatchdogRef = useRef<number | null>(null);
  const relayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const relayOutQueueRef = useRef<Array<Record<string, unknown>>>([]);
  const relayLastSeqRef = useRef(0);
  const relayLastEvIdRef = useRef(0);
  const hostRelayActiveRef = useRef(false);
  const transportModeRef = useRef<'webrtc' | 'relay'>('webrtc');
  const rtcStateRef = useRef('disconnected');
  const appliedAnswerSdpRef = useRef<string | null>(null);
  const appliedIceCountRef = useRef(0);
  const activePermissionsRef = useRef<RemotePermissions>(DEFAULT_PERMS);
  const lastMouseSentRef = useRef(0);

  useEffect(() => {
    rtcStateRef.current = rtcState;
  }, [rtcState]);

  useEffect(() => {
    transportModeRef.current = transportMode;
  }, [transportMode]);

  useEffect(() => {
    companionConnectedRef.current = companionConnected;
    if (activeMode === 'host' && dcRef.current?.readyState === 'open') {
      dcRef.current.send(
        JSON.stringify({ type: 'host_status', companionLinked: companionConnected })
      );
    }
  }, [companionConnected, activeMode]);

  useEffect(() => {
    activePermissionsRef.current = activeSession?.permissions ?? DEFAULT_PERMS;
  }, [activeSession?.permissions]);

  // Bind captured/incoming MediaStream once the <video> element mounts
  useEffect(() => {
    if (activeMode === 'host' && hostVideoRef.current && localStreamRef.current) {
      if (hostVideoRef.current.srcObject !== localStreamRef.current) {
        hostVideoRef.current.srcObject = localStreamRef.current;
      }
      void hostVideoRef.current.play().catch(() => {});
    }
    if (activeMode === 'controller' && remoteVideoRef.current && remoteStreamRef.current) {
      if (remoteVideoRef.current.srcObject !== remoteStreamRef.current) {
        remoteVideoRef.current.srcObject = remoteStreamRef.current;
      }
      void remoteVideoRef.current.play().catch(() => {});
    }
  }, [activeMode, activeSession?.id, tab, rtcState]);

  useEffect(() => {
    const t = window.setInterval(() => {
      setGmailCooldown((p) => (p > 0 ? p - 1 : 0));
      setGmailExpiresIn((p) => (p > 0 ? p - 1 : 0));
    }, 1000);
    return () => window.clearInterval(t);
  }, []);

  const cleanupWebRtc = useCallback(() => {
    if (pollTimerRef.current) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    if (relayTimerRef.current) {
      window.clearInterval(relayTimerRef.current);
      relayTimerRef.current = null;
    }
    if (relayWatchdogRef.current) {
      window.clearTimeout(relayWatchdogRef.current);
      relayWatchdogRef.current = null;
    }
    if (dcRef.current) {
      try {
        dcRef.current.close();
      } catch {}
      dcRef.current = null;
    }
    if (pcRef.current) {
      try {
        pcRef.current.close();
      } catch {}
      pcRef.current = null;
    }
    if (localStreamRef.current) {
      for (const track of localStreamRef.current.getTracks()) {
        track.stop();
      }
      localStreamRef.current = null;
    }
    remoteStreamRef.current = null;
    if (hostVideoRef.current) {
      hostVideoRef.current.srcObject = null;
    }
    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = null;
    }
    relayOutQueueRef.current = [];
    relayLastSeqRef.current = 0;
    relayLastEvIdRef.current = 0;
    hostRelayActiveRef.current = false;
    appliedAnswerSdpRef.current = null;
    appliedIceCountRef.current = 0;
    setHostCompanionLinked(false);
    setTransportMode('webrtc');
    setRelayFrameUrl(null);
    setRtcState('disconnected');
    setActiveMode('idle');
    setRemoteCursor(null);
  }, []);

  const loadHubData = useCallback(async () => {
    try {
      const res = await api.listRemoteSessions();
      setSessions(res.sessions);
      setAuditLogs(res.auditLogs);
    } catch (err) {
      setHubError(err instanceof Error ? err.message : 'Failed to load remote sessions.');
    }
  }, []);

  const checkStepUpStatus = useCallback(async () => {
    setCheckingStepUp(true);
    setAuthErr('');
    try {
      const st = await api.getRemoteStepUpStatus();
      setStepUp(st);
      if (st.verified) {
        await loadHubData();
      }
    } catch (err) {
      setAuthErr(err instanceof Error ? err.message : 'Failed to verify step-up status.');
    } finally {
      setCheckingStepUp(false);
    }
  }, [loadHubData]);

  // Bind captured/incoming MediaStream once the <video> element mounts
  useEffect(() => {
    if (activeMode === 'host' && hostVideoRef.current && localStreamRef.current) {
      if (hostVideoRef.current.srcObject !== localStreamRef.current) {
        hostVideoRef.current.srcObject = localStreamRef.current;
      }
      void hostVideoRef.current.play().catch(() => {});
    }
    if (activeMode === 'controller' && remoteVideoRef.current && remoteStreamRef.current) {
      if (remoteVideoRef.current.srcObject !== remoteStreamRef.current) {
        remoteVideoRef.current.srcObject = remoteStreamRef.current;
      }
      void remoteVideoRef.current.play().catch(() => {});
    }
  }, [activeMode, activeSession?.id, tab, rtcState]);

  useEffect(() => {
    if (open) {
      setHubError('');
      setHubNotice('');
      setOtpCode('');
      setTab(user.role === 'editor' ? 'host' : 'connect');
      void checkStepUpStatus();
    } else {
      cleanupWebRtc();
      setActiveSession(null);
    }
  }, [open, user.role, checkStepUpStatus, cleanupWebRtc]);

  if (!open) return null;

  // Step-Up 2FA Handlers
  const handleStepUpVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(otpCode)) return;
    setAuthErr('');
    setAuthBusy(true);
    try {
      const res =
        authMethod === 'gmail'
          ? await api.verifyRemoteStepUpGmailOtp(otpCode)
          : await api.verifyRemoteStepUpTotp(otpCode);
      setStepUp((prev) =>
        prev
          ? { ...prev, verified: res.verified, expiresAt: res.expiresAt }
          : {
              verified: res.verified,
              expiresAt: res.expiresAt,
              gmailOtpTarget: 'svikas93844@gmail.com',
              totpEnabled: user.totpEnabled,
            }
      );
      setOtpCode('');
      await loadHubData();
    } catch (err) {
      setAuthErr(err instanceof Error ? err.message : 'Step-up verification failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSendStepUpGmail = async () => {
    if (authBusy || gmailCooldown > 0) return;
    setAuthErr('');
    setGmailSentMsg('');
    setAuthBusy(true);
    try {
      const res = await api.sendRemoteStepUpGmailOtp();
      setGmailSentMsg(`6-digit OTP sent to ${res.toEmail} (valid for 2m).`);
      setGmailCooldown(30);
      setGmailExpiresIn(res.expiresInSeconds || 120);
    } catch (err) {
      setAuthErr(err instanceof Error ? err.message : 'Failed to send Gmail OTP.');
    } finally {
      setAuthBusy(false);
    }
  };

  // Windows Companion WS pairing
  const connectCompanion = () => {
    const clean = companionToken.trim().toUpperCase();
    if (!clean) {
      setCompanionMsg('Enter the Pairing Token shown in your local Windows Companion window.');
      return;
    }
    if (companionWsRef.current) {
      try {
        companionWsRef.current.close();
      } catch {}
    }
    const ws = new WebSocket(`ws://127.0.0.1:9876/?token=${encodeURIComponent(clean)}`);
    ws.onopen = () => {
      setCompanionConnected(true);
      setCompanionMsg('OS Companion linked on 127.0.0.1:9876 (Real Windows mouse/keyboard active).');
    };
    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(String(ev.data)) as {
          type?: string;
          text?: string;
          name?: string;
        };
        if (msg.type === 'clipboard_value' && typeof msg.text === 'string') {
          dcRef.current?.send(JSON.stringify({ type: 'clipboard_value', text: msg.text }));
        } else if (msg.type === 'file_saved' && msg.name) {
          setHubNotice(`Saved incoming file to Downloads\\DaySync-Received: ${msg.name}`);
        }
      } catch {}
    };
    ws.onerror = () => {
      setCompanionConnected(false);
      setCompanionMsg(
        'Could not reach 127.0.0.1:9876. Start companion/host-agent.mjs on this PC or check token.'
      );
    };
    ws.onclose = () => {
      setCompanionConnected(false);
    };
    companionWsRef.current = ws;
  };

  const forwardToCompanion = (payload: Record<string, unknown>) => {
    if (companionWsRef.current && companionWsRef.current.readyState === WebSocket.OPEN) {
      companionWsRef.current.send(JSON.stringify(payload));
      return true;
    }
    return false;
  };

  const sendHostToController = (payload: Record<string, unknown>) => {
    if (dcRef.current?.readyState === 'open') {
      dcRef.current.send(JSON.stringify(payload));
    } else {
      relayOutQueueRef.current.push(payload);
    }
  };

  // Capture compressed JPEG frame from shared screen video when HTTPS Cloud Relay is active
  const captureHostRelayFrame = (): string | null => {
    const vid = hostVideoRef.current;
    if (!vid || vid.videoWidth === 0 || vid.videoHeight === 0) return null;
    if (!relayCanvasRef.current) {
      relayCanvasRef.current = document.createElement('canvas');
    }
    const maxW = 1120;
    const scale = Math.min(1, maxW / vid.videoWidth);
    const w = Math.max(320, Math.round(vid.videoWidth * scale));
    const h = Math.max(180, Math.round(vid.videoHeight * scale));
    const canvas = relayCanvasRef.current;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(vid, 0, 0, w, h);
    return canvas.toDataURL('image/jpeg', 0.56);
  };

  // Handle incoming control events on Host side (used by BOTH WebRTC DataChannel & HTTPS Relay)
  const handleHostControlObject = async (msg: Record<string, unknown>) => {
    const perms = activePermissionsRef.current;
    const type = String(msg.type || '');

    if (perms.screenOnly && type !== 'clipboard_request') {
      return;
    }

    if (
      (type === 'mouse_move' ||
        type === 'mouse_down' ||
        type === 'mouse_up' ||
        type === 'mouse_click' ||
        type === 'mouse_dblclick' ||
        type === 'mouse_wheel') &&
      perms.mouseControl
    ) {
      if (typeof msg.nx === 'number' && typeof msg.ny === 'number') {
        setRemoteCursor({ x: msg.nx, y: msg.ny });
      }
      forwardToCompanion(msg);
      return;
    }

    if (type === 'key_press' && perms.keyboardInput) {
      forwardToCompanion(msg);
      return;
    }

    if (type === 'clipboard_set' && perms.clipboardSync && typeof msg.text === 'string') {
      setClipboardText(msg.text);
      if (!forwardToCompanion(msg)) {
        try {
          await navigator.clipboard.writeText(msg.text);
        } catch {}
      }
      return;
    }

    if (type === 'clipboard_get' && perms.clipboardSync) {
      if (!forwardToCompanion({ type: 'clipboard_get' })) {
        try {
          const text = await navigator.clipboard.readText();
          sendHostToController({ type: 'clipboard_value', text });
        } catch {}
      }
      return;
    }

    if (
      type === 'file_save' &&
      perms.fileTransfer &&
      typeof msg.name === 'string' &&
      typeof msg.base64 === 'string'
    ) {
      if (!forwardToCompanion(msg)) {
        const binary = atob(msg.base64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
        const blob = new Blob([bytes]);
        const url = URL.createObjectURL(blob);
        setReceivedFiles((prev) => [{ name: String(msg.name), url }, ...prev]);
        setHubNotice(`Received file "${msg.name}" over Remote Control.`);
      }
    }
  };

  const handleHostDataChannelMessage = async (raw: string) => {
    let msg: Record<string, unknown>;
    try {
      msg = JSON.parse(raw) as Record<string, unknown>;
    } catch {
      return;
    }
    await handleHostControlObject(msg);
  };

  // Start Host Mode on THIS PC
  const startHostSession = async () => {
    setHubError('');
    setHubNotice('');
    cleanupWebRtc();

    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: { ideal: 30, max: 60 } },
        audio: false,
      });
      localStreamRef.current = stream;
      if (hostVideoRef.current) {
        hostVideoRef.current.srcObject = stream;
      }

      const { iceServers } = await api.getRemoteIceServers();
      const pc = new RTCPeerConnection({ iceServers });
      pcRef.current = pc;

      for (const track of stream.getTracks()) {
        pc.addTrack(track, stream);
      }

      const dc = pc.createDataChannel('daysync-control');
      dcRef.current = dc;
      dc.onmessage = (ev) => void handleHostDataChannelMessage(String(ev.data));
      dc.onopen = () => {
        setRtcState('connected');
        dc.send(
          JSON.stringify({
            type: 'host_status',
            companionLinked: companionConnectedRef.current,
          })
        );
      };
      dc.onclose = () => setRtcState('disconnected');

      const updateHostRtcStatus = () => {
        const state = pc.connectionState;
        const ice = pc.iceConnectionState;
        if (state === 'connected' || ice === 'connected' || ice === 'completed') {
          setRtcState('connected');
        } else if (state === 'failed' || ice === 'failed') {
          setRtcState('failed');
          setHubError(
            'WebRTC connection failed (firewall/symmetric NAT blocked P2P). Try same Wi-Fi or configure TURN_URL in Cloudflare.'
          );
        } else {
          setRtcState(state === 'new' ? 'waiting' : state);
        }
      };
      pc.onconnectionstatechange = updateHostRtcStatus;
      pc.oniceconnectionstatechange = updateHostRtcStatus;

      // Buffer ICE candidates synchronously BEFORE setLocalDescription so nothing is lost
      const iceBuffer: Array<{
        candidate: string;
        sdpMid?: string | null;
        sdpMLineIndex?: number | null;
      }> = [];
      let hostSessionId: string | null = null;
      let flushingIce = false;

      const flushHostIce = async () => {
        if (!hostSessionId || flushingIce || iceBuffer.length === 0) return;
        flushingIce = true;
        try {
          while (iceBuffer.length > 0) {
            const batch = iceBuffer.splice(0, iceBuffer.length);
            await api
              .sendRemoteSignal(hostSessionId, {
                peerSide: 'host',
                iceCandidates: batch,
              })
              .catch(() => {});
          }
        } finally {
          flushingIce = false;
        }
      };

      pc.onicecandidate = (ev) => {
        if (ev.candidate) {
          iceBuffer.push({
            candidate: ev.candidate.candidate,
            sdpMid: ev.candidate.sdpMid,
            sdpMLineIndex: ev.candidate.sdpMLineIndex,
          });
          void flushHostIce();
        }
      };

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      const created = await api.createRemoteSession(JSON.stringify(offer), presetPerms);
      const session = created.session;
      hostSessionId = session.id;
      void flushHostIce();

      setActiveSession(session);
      setActiveMode('host');
      setRtcState('waiting');
      setHubNotice(
        `Workstation armed! Share code ${session.sessionCode} with your remote browser.`
      );

      // Stop automatically if user clicks browser's native "Stop sharing" button
      const videoTrack = stream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.onended = () => {
          void stopAndTerminateSession(session.id);
        };
      }

      // Poll for Controller SDP Answer, ICE candidates, Governance updates, & Relay fallback check
      let hostRelayBusy = false;
      const startHostRelayPump = (sessId: string) => {
        if (relayTimerRef.current) return;
        hostRelayActiveRef.current = true;
        setTransportMode('relay');
        setRtcState('relay');
        setHubNotice('Switched to HTTPS Cloud Relay automatically (peer network blocked direct P2P).');
        relayTimerRef.current = window.setInterval(async () => {
          if (hostRelayBusy) return;
          hostRelayBusy = true;
          try {
            const frameData = captureHostRelayFrame();
            const outBatch = relayOutQueueRef.current.splice(0, relayOutQueueRef.current.length);
            const relayRes = await api.relayRemoteSession(sessId, {
              peerSide: 'host',
              frameData,
              companionLinked: companionConnectedRef.current,
              afterEventId: relayLastEvIdRef.current,
              outgoingEvents: outBatch,
            });
            relayLastEvIdRef.current = relayRes.lastEventId;
            for (const ev of relayRes.events) {
              await handleHostControlObject(ev.payload);
            }
          } catch {
            // Stop cleanly on next poll if terminated
          } finally {
            hostRelayBusy = false;
          }
        }, 450);
      };

      pollTimerRef.current = window.setInterval(async () => {
        try {
          const { session: latest } = await api.getRemoteSession(session.id);
          setActiveSession(latest);

          if (latest.status === 'terminated') {
            cleanupWebRtc();
            setHubNotice('Session terminated.');
            void loadHubData();
            return;
          }

          if (latest.answerSdp && appliedAnswerSdpRef.current !== latest.answerSdp) {
            appliedAnswerSdpRef.current = latest.answerSdp;
            appliedIceCountRef.current = 0;
            await pc.setRemoteDescription(JSON.parse(latest.answerSdp));
          }

          if (latest.controllerIce.length > appliedIceCountRef.current) {
            const fresh = latest.controllerIce.slice(appliedIceCountRef.current);
            appliedIceCountRef.current = latest.controllerIce.length;
            for (const cand of fresh) {
              await pc.addIceCandidate(cand).catch(() => {});
            }
          }

          // Check if Viewer requested Cloud Relay fallback (e.g. mobile hotspot/CGNAT)
          if (!hostRelayActiveRef.current) {
            const relayCheck = await api.relayRemoteSession(session.id, {
              peerSide: 'host',
              companionLinked: companionConnectedRef.current,
              afterEventId: relayLastEvIdRef.current,
            });
            relayLastEvIdRef.current = relayCheck.lastEventId;
            for (const ev of relayCheck.events) {
              await handleHostControlObject(ev.payload);
            }
            if (relayCheck.relayRequested) {
              startHostRelayPump(session.id);
            }
          }
        } catch {}
      }, 850);

      void loadHubData();
    } catch (err) {
      cleanupWebRtc();
      setHubError(
        err instanceof Error ? err.message : 'Screen sharing permission was cancelled or failed.'
      );
    }
  };

  // Activate HTTPS Cloud Relay fallback on Controller if WebRTC P2P is blocked by NAT/Hotspot
  const activateControllerRelay = useCallback(
    async (sessionId: string) => {
      if (relayTimerRef.current) return;
      if (relayWatchdogRef.current) {
        window.clearTimeout(relayWatchdogRef.current);
        relayWatchdogRef.current = null;
      }
      setHubError('');
      setTransportMode('relay');
      setRtcState('relay');
      setHubNotice('Direct WebRTC blocked by network — connected via HTTPS Cloud Relay!');

      let busy = false;
      const tick = async () => {
        if (busy) return;
        busy = true;
        try {
          const outBatch = relayOutQueueRef.current.splice(0, relayOutQueueRef.current.length);
          const relayRes = await api.relayRemoteSession(sessionId, {
            peerSide: 'controller',
            requestRelay: true,
            afterFrameSeq: relayLastSeqRef.current,
            afterEventId: relayLastEvIdRef.current,
            outgoingEvents: outBatch,
          });
          setActiveSession(relayRes.session);
          setHostCompanionLinked(relayRes.companionLinked);
          if (relayRes.frameSeq > relayLastSeqRef.current && relayRes.frameData) {
            relayLastSeqRef.current = relayRes.frameSeq;
            setRelayFrameUrl(relayRes.frameData);
          }
          relayLastEvIdRef.current = relayRes.lastEventId;
          for (const ev of relayRes.events) {
            if (ev.payload.type === 'clipboard_value' && typeof ev.payload.text === 'string') {
              setClipboardText(ev.payload.text);
              setHubNotice('Pulled clipboard text from Host workstation.');
            }
          }
        } catch {
          cleanupWebRtc();
          setHubNotice('Session ended or disconnected.');
          void loadHubData();
        } finally {
          busy = false;
        }
      };

      void tick();
      relayTimerRef.current = window.setInterval(() => void tick(), 400);
    },
    [cleanupWebRtc, loadHubData]
  );

  // Join an Armed Host Session as Controller
  const joinRemoteSession = async (idOrCode: string) => {
    const clean = idOrCode.trim();
    if (!clean) {
      setHubError('Enter a 6-character Session Code or select an armed host session.');
      return;
    }

    setHubError('');
    setHubNotice('');
    cleanupWebRtc();

    try {
      const { session } = await api.getRemoteSession(clean);
      if (session.status === 'terminated' || !session.offerSdp) {
        setHubError('Host workstation is offline or not sharing right now.');
        return;
      }

      const { iceServers } = await api.getRemoteIceServers();
      const pc = new RTCPeerConnection({ iceServers });
      pcRef.current = pc;

      pc.ontrack = (ev) => {
        const incoming = ev.streams[0] ?? new MediaStream([ev.track]);
        remoteStreamRef.current = incoming;
        if (remoteVideoRef.current) {
          remoteVideoRef.current.srcObject = incoming;
          void remoteVideoRef.current.play().catch(() => {});
        }
      };

      pc.ondatachannel = (ev) => {
        const dc = ev.channel;
        dcRef.current = dc;
        dc.onopen = () => setRtcState('connected');
        dc.onclose = () => setRtcState('disconnected');
        dc.onmessage = (msgEv) => {
          try {
            const parsed = JSON.parse(String(msgEv.data)) as {
              type?: string;
              text?: string;
              permissions?: RemotePermissions;
              companionLinked?: boolean;
            };
            if (parsed.type === 'clipboard_value' && typeof parsed.text === 'string') {
              setClipboardText(parsed.text);
              setHubNotice('Pulled clipboard text from Host workstation.');
            } else if (parsed.type === 'permissions_sync' && parsed.permissions) {
              setActiveSession((prev) =>
                prev ? { ...prev, permissions: parsed.permissions! } : prev
              );
            } else if (parsed.type === 'host_status' && typeof parsed.companionLinked === 'boolean') {
              setHostCompanionLinked(parsed.companionLinked);
            }
          } catch {}
        };
      };

      const updateCtrlRtcStatus = () => {
        const state = pc.connectionState;
        const ice = pc.iceConnectionState;
        if (state === 'connected' || ice === 'connected' || ice === 'completed') {
          if (relayWatchdogRef.current) {
            window.clearTimeout(relayWatchdogRef.current);
            relayWatchdogRef.current = null;
          }
          setRtcState('connected');
        } else if (state === 'failed' || ice === 'failed') {
          void activateControllerRelay(session.id);
        } else {
          setRtcState(state === 'new' ? 'connecting' : state);
        }
      };
      pc.onconnectionstatechange = updateCtrlRtcStatus;
      pc.oniceconnectionstatechange = updateCtrlRtcStatus;

      // Register ICE handler BEFORE setLocalDescription so zero candidates are missed
      const iceBuffer: Array<{
        candidate: string;
        sdpMid?: string | null;
        sdpMLineIndex?: number | null;
      }> = [];
      let ctrlSessionId: string | null = null;
      let flushing = false;

      const flushCtrlIce = async () => {
        if (!ctrlSessionId || flushing || iceBuffer.length === 0) return;
        flushing = true;
        try {
          while (iceBuffer.length > 0) {
            const batch = iceBuffer.splice(0, iceBuffer.length);
            await api
              .sendRemoteSignal(ctrlSessionId, {
                peerSide: 'controller',
                iceCandidates: batch,
              })
              .catch(() => {});
          }
        } finally {
          flushing = false;
        }
      };

      pc.onicecandidate = (ev) => {
        if (ev.candidate) {
          iceBuffer.push({
            candidate: ev.candidate.candidate,
            sdpMid: ev.candidate.sdpMid,
            sdpMLineIndex: ev.candidate.sdpMLineIndex,
          });
          void flushCtrlIce();
        }
      };

      await pc.setRemoteDescription(JSON.parse(session.offerSdp));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);

      const updatedRes = await api.sendRemoteSignal(session.id, {
        peerSide: 'controller',
        answerSdp: JSON.stringify(answer),
      });
      ctrlSessionId = updatedRes.session.id;
      void flushCtrlIce();

      setActiveSession(updatedRes.session);
      setActiveMode('controller');
      setTab('connect');
      setRtcState('connecting');

      // Watchdog: if direct WebRTC doesn't connect within 4.5s (e.g. mobile hotspot/CGNAT), auto-switch to Cloud Relay
      relayWatchdogRef.current = window.setTimeout(() => {
        if (rtcStateRef.current !== 'connected' && transportModeRef.current !== 'relay') {
          void activateControllerRelay(session.id);
        }
      }, 4500);

      for (const cand of updatedRes.session.hostIce) {
        await pc.addIceCandidate(cand).catch(() => {});
      }
      appliedIceCountRef.current = updatedRes.session.hostIce.length;

      // Poll for new host ICE candidates, live permission updates, and session termination
      pollTimerRef.current = window.setInterval(async () => {
        try {
          const { session: latest } = await api.getRemoteSession(session.id);
          setActiveSession(latest);

          if (latest.status === 'terminated') {
            cleanupWebRtc();
            setHubNotice('Session was terminated by the Host or Editor.');
            void loadHubData();
            return;
          }

          if (latest.hostIce.length > appliedIceCountRef.current) {
            const fresh = latest.hostIce.slice(appliedIceCountRef.current);
            appliedIceCountRef.current = latest.hostIce.length;
            for (const cand of fresh) {
              await pc.addIceCandidate(cand).catch(() => {});
            }
          }
        } catch {}
      }, 750);
    } catch (err) {
      cleanupWebRtc();
      setHubError(err instanceof Error ? err.message : 'Failed to connect to remote host.');
    }
  };

  const stopAndTerminateSession = async (sessionId?: string) => {
    const id = sessionId || activeSession?.id;
    cleanupWebRtc();
    if (id) {
      try {
        await api.terminateRemoteSession(id);
      } catch {}
    }
    setActiveSession(null);
    await loadHubData();
  };

  // Editor Dynamic Permission Toggle
  const togglePermission = async (key: keyof RemotePermissions) => {
    if (!activeSession || user.role !== 'editor') return;
    const nextVal = !activeSession.permissions[key];
    const optimistic: RemotePermissions = {
      ...activeSession.permissions,
      [key]: nextVal,
    };
    setActiveSession((prev) => (prev ? { ...prev, permissions: optimistic } : prev));
    if (dcRef.current?.readyState === 'open') {
      dcRef.current.send(JSON.stringify({ type: 'permissions_sync', permissions: optimistic }));
    }
    try {
      const res = await api.updateRemotePermissions(activeSession.id, { [key]: nextVal });
      setActiveSession(res.session);
      await loadHubData();
    } catch (err) {
      setHubError(err instanceof Error ? err.message : 'Failed to update permission.');
    }
  };

  const renderPermissionPills = (
    targetPerms: RemotePermissions,
    interactive: boolean,
    onToggle: (key: keyof RemotePermissions) => void
  ) => (
    <div className="flex flex-wrap items-center gap-2">
      {PERMISSION_OPTIONS.map(({ key, label, icon: Icon }) => {
        const active = targetPerms[key];
        const isScreenOnlyLock = key === 'screenOnly';
        return (
          <button
            key={key}
            type="button"
            disabled={!interactive}
            onClick={() => onToggle(key)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition ${
              isScreenOnlyLock
                ? active
                  ? 'border-amber-400 bg-amber-100 text-amber-950'
                  : 'border-slate-300 bg-white text-slate-600'
                : active && !targetPerms.screenOnly
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                  : 'border-slate-300 bg-slate-100 text-slate-500 line-through'
            } ${!interactive ? 'cursor-default' : 'hover:brightness-95'}`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}: {active ? 'ON' : 'OFF'}
          </button>
        );
      })}
    </div>
  );

  // Controller Mouse/Key/Clipboard/File Helpers
  const sendControlEvent = (payload: Record<string, unknown>) => {
    if (dcRef.current && dcRef.current.readyState === 'open') {
      dcRef.current.send(JSON.stringify(payload));
      return;
    }
    if (transportModeRef.current === 'relay' && activeSession) {
      relayOutQueueRef.current.push(payload);
      // Immediately flush discrete clicks/keys instead of waiting for next interval
      if (payload.type !== 'mouse_move') {
        const batch = relayOutQueueRef.current.splice(0, relayOutQueueRef.current.length);
        void api
          .relayRemoteSession(activeSession.id, {
            peerSide: 'controller',
            requestRelay: true,
            afterFrameSeq: relayLastSeqRef.current,
            afterEventId: relayLastEvIdRef.current,
            outgoingEvents: batch,
          })
          .catch(() => {});
      }
    }
  };

  const getNormalizedCoords = (e: React.MouseEvent<HTMLVideoElement | HTMLImageElement>) => {
    const el = e.currentTarget;
    const rect = el.getBoundingClientRect();
    let contentLeft = rect.left;
    let contentTop = rect.top;
    let contentWidth = Math.max(1, rect.width);
    let contentHeight = Math.max(1, rect.height);

    const mediaW =
      el instanceof HTMLVideoElement ? el.videoWidth : (el as HTMLImageElement).naturalWidth;
    const mediaH =
      el instanceof HTMLVideoElement ? el.videoHeight : (el as HTMLImageElement).naturalHeight;

    // Account for object-contain letterboxing when media aspect != container aspect
    if (mediaW > 0 && mediaH > 0 && rect.width > 0 && rect.height > 0) {
      const videoRatio = mediaW / mediaH;
      const boxRatio = rect.width / rect.height;
      if (boxRatio > videoRatio) {
        contentHeight = rect.height;
        contentWidth = rect.height * videoRatio;
        contentLeft = rect.left + (rect.width - contentWidth) / 2;
      } else {
        contentWidth = rect.width;
        contentHeight = rect.width / videoRatio;
        contentTop = rect.top + (rect.height - contentHeight) / 2;
      }
    }

    const nx = Math.max(0, Math.min(1, (e.clientX - contentLeft) / Math.max(1, contentWidth)));
    const ny = Math.max(0, Math.min(1, (e.clientY - contentTop) / Math.max(1, contentHeight)));
    return { nx, ny };
  };

  const buildRemoteSurfaceHandlers = () => ({
    onMouseMove: (e: React.MouseEvent<HTMLVideoElement | HTMLImageElement>) => {
      if (!interactiveAllowed || !perms.mouseControl) return;
      const now = Date.now();
      if (now - lastMouseSentRef.current < 45) return;
      lastMouseSentRef.current = now;
      const { nx, ny } = getNormalizedCoords(e);
      sendControlEvent({ type: 'mouse_move', nx, ny });
    },
    onMouseDown: (e: React.MouseEvent<HTMLVideoElement | HTMLImageElement>) => {
      remoteStageRef.current?.focus();
      if (!interactiveAllowed || !perms.mouseControl) return;
      const { nx, ny } = getNormalizedCoords(e);
      sendControlEvent({
        type: 'mouse_down',
        nx,
        ny,
        button: e.button === 2 ? 2 : 0,
      });
    },
    onMouseUp: (e: React.MouseEvent<HTMLVideoElement | HTMLImageElement>) => {
      if (!interactiveAllowed || !perms.mouseControl) return;
      const { nx, ny } = getNormalizedCoords(e);
      sendControlEvent({
        type: 'mouse_up',
        nx,
        ny,
        button: e.button === 2 ? 2 : 0,
      });
    },
    onDoubleClick: (e: React.MouseEvent<HTMLVideoElement | HTMLImageElement>) => {
      if (!interactiveAllowed || !perms.mouseControl) return;
      const { nx, ny } = getNormalizedCoords(e);
      sendControlEvent({ type: 'mouse_dblclick', nx, ny });
    },
    onContextMenu: (e: React.MouseEvent<HTMLVideoElement | HTMLImageElement>) => {
      if (!interactiveAllowed || !perms.mouseControl) return;
      e.preventDefault();
    },
    onWheel: (e: React.WheelEvent<HTMLVideoElement | HTMLImageElement>) => {
      if (!interactiveAllowed || !perms.mouseControl) return;
      sendControlEvent({ type: 'mouse_wheel', deltaY: e.deltaY });
    },
  });

  const handleRemoteFileUpload = async (file: File) => {
    if (!activeSession || activeSession.permissions.screenOnly || !activeSession.permissions.fileTransfer) {
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setHubError('For direct P2P WebRTC file transfer, keep files under 4 MB.');
      return;
    }
    const buf = new Uint8Array(await file.arrayBuffer());
    let bin = '';
    for (let i = 0; i < buf.length; i++) bin += String.fromCharCode(buf[i]);
    const base64 = btoa(bin);
    sendControlEvent({ type: 'file_save', name: file.name, base64 });
    setHubNotice(`Sent "${file.name}" directly to Host workstation.`);
  };

  const perms = activeSession?.permissions ?? DEFAULT_PERMS;
  const interactiveAllowed = !perms.screenOnly;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-2 backdrop-blur-sm sm:p-4">
      <div className="flex max-h-[95vh] w-full max-w-7xl flex-col overflow-hidden rounded-2xl border border-slate-300 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-950 px-5 py-4 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white">
              <Monitor className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display text-lg font-extrabold tracking-tight">
                  Remote Workstation Control
                </h2>
                {stepUp?.verified && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300 border border-emerald-400/30">
                    <ShieldCheck className="h-3 w-3" />
                    Step-Up 2FA Verified
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400">
                Zero-Trust WebRTC Control · Active only while Host PC is armed
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              if (activeMode === 'host' && activeSession) {
                void stopAndTerminateSession(activeSession.id);
              } else {
                cleanupWebRtc();
              }
              onClose();
            }}
            aria-label="Close Remote Workstation"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6">
          {checkingStepUp && !stepUp ? (
            <div className="py-16 text-center text-sm font-medium text-slate-500">
              Checking Remote Control Step-Up 2FA status...
            </div>
          ) : !stepUp?.verified ? (
            /* MANDATORY STEP-UP 2FA CHALLENGE */
            <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-slate-50 p-6 shadow-sm">
              <div className="mb-4 flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                  <ShieldAlert className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="font-display text-base font-extrabold text-slate-950">
                    Step-Up 2FA Required
                  </h3>
                  <p className="text-xs text-slate-600">
                    Fresh verification for <span className="font-bold">{user.username}</span> ({user.role}) before workstation access.
                  </p>
                </div>
              </div>

              <div className="mb-4 grid grid-cols-2 rounded-xl border border-slate-300 bg-white p-1 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMethod('totp');
                    setAuthErr('');
                    setOtpCode('');
                  }}
                  className={`flex items-center justify-center gap-1.5 rounded-lg py-2 transition ${
                    authMethod === 'totp'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 hover:text-slate-950'
                  }`}
                >
                  <Smartphone className="h-3.5 w-3.5" />
                  Authenticator
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMethod('gmail');
                    setAuthErr('');
                    setOtpCode('');
                  }}
                  className={`flex items-center justify-center gap-1.5 rounded-lg py-2 transition ${
                    authMethod === 'gmail'
                      ? 'bg-rose-600 text-white'
                      : 'text-slate-600 hover:text-slate-950'
                  }`}
                >
                  <Mail className="h-3.5 w-3.5" />
                  Gmail OTP (2m)
                </button>
              </div>

              {authMethod === 'gmail' && (
                <div className="mb-4 rounded-xl border border-rose-200 bg-white p-3.5">
                  <div className="text-xs font-bold text-slate-900">
                    Fallback Gmail OTP → <span className="font-mono text-rose-700">{stepUp?.gmailOtpTarget}</span>
                  </div>
                  <button
                    type="button"
                    disabled={authBusy || gmailCooldown > 0}
                    onClick={() => void handleSendStepUpGmail()}
                    className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-900 hover:bg-slate-100 disabled:opacity-60"
                  >
                    <Send className="h-3.5 w-3.5 text-rose-600" />
                    {gmailCooldown > 0
                      ? `Resend in ${gmailCooldown}s`
                      : gmailSentMsg
                        ? 'Resend 2-Min OTP to Gmail'
                        : 'Send 2-Min OTP to Gmail'}
                  </button>
                  {gmailSentMsg && (
                    <div className="mt-2 text-[11px] font-semibold text-emerald-700">
                      {gmailSentMsg}{' '}
                      {gmailExpiresIn > 0 &&
                        `(${Math.floor(gmailExpiresIn / 60)}:${String(
                          gmailExpiresIn % 60
                        ).padStart(2, '0')})`}
                    </div>
                  )}
                </div>
              )}

              <form onSubmit={handleStepUpVerify} className="space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase text-slate-700">
                    {authMethod === 'gmail'
                      ? 'Enter 6-Digit Gmail OTP'
                      : 'Enter 6-Digit Google Authenticator Code'}
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                    placeholder="123456"
                    className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-center font-mono text-lg font-bold tracking-[0.3em] text-slate-950 outline-none focus:border-blue-600"
                  />
                </div>

                {authErr && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800">
                    {authErr}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={authBusy || otpCode.length !== 6}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-slate-800 disabled:opacity-50"
                >
                  <Lock className="h-4 w-4" />
                  {authBusy ? 'Verifying...' : 'Unlock Remote Workstation'}
                </button>
              </form>
            </div>
          ) : (
            /* REMOTE WORKSTATION HUB */
            <div className="space-y-5">
              {/* Tabs (Editor: Share This PC + Audit Log; Viewer: Access Remote Desktop only) */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
                {isEditor ? (
                  <div className="inline-flex rounded-xl border border-slate-300 bg-slate-100 p-1 text-xs font-bold">
                    <button
                      type="button"
                      onClick={() => setTab('host')}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 transition ${
                        tab === 'host'
                          ? 'bg-white text-slate-950 shadow-sm'
                          : 'text-slate-600 hover:text-slate-950'
                      }`}
                    >
                      <Monitor className="h-3.5 w-3.5" />
                      Share This PC
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTab('audit');
                        void loadHubData();
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 transition ${
                        tab === 'audit'
                          ? 'bg-white text-slate-950 shadow-sm'
                          : 'text-slate-600 hover:text-slate-950'
                      }`}
                    >
                      <History className="h-3.5 w-3.5" />
                      Audit Log ({auditLogs.length})
                    </button>
                  </div>
                ) : (
                  <div className="inline-flex items-center gap-2 text-sm font-extrabold text-slate-950">
                    <Wifi className="h-4 w-4 text-blue-600" />
                    Access Remote Desktop (Shared by Editor)
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => void loadHubData()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Refresh
                </button>
              </div>

              {hubError && (
                <div className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-2.5 text-xs font-bold text-rose-800">
                  {hubError}
                </div>
              )}
              {hubNotice && (
                <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-900">
                  {hubNotice}
                </div>
              )}

              {/* Dynamic Governance Strip (when a session is active/waiting) */}
              {activeSession && (
                <div className="rounded-2xl border border-slate-300 bg-slate-50 p-4">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="rounded-md bg-slate-950 px-2.5 py-1 font-mono font-extrabold text-amber-300">
                        CODE: {activeSession.sessionCode}
                      </span>
                      <span className="font-bold text-slate-900">
                        Host: {activeSession.hostUsername}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-bold uppercase ${
                          rtcState === 'connected' || transportMode === 'relay'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-blue-100 text-blue-800'
                        }`}
                      >
                        {transportMode === 'relay'
                          ? 'Cloud Relay: Connected'
                          : `WebRTC: ${rtcState}`}
                      </span>
                      {!isEditor && transportMode !== 'relay' && rtcState !== 'connected' && (
                        <button
                          type="button"
                          onClick={() => void activateControllerRelay(activeSession.id)}
                          className="rounded-lg border border-amber-300 bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-900 hover:bg-amber-200"
                        >
                          Switch to Cloud Relay
                        </button>
                      )}
                    </div>

                    {(user.role === 'editor' || activeMode === 'host') && (
                      <button
                        type="button"
                        onClick={() => void stopAndTerminateSession(activeSession.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-700"
                      >
                        <Power className="h-3.5 w-3.5" />
                        Terminate Session
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-extrabold uppercase tracking-wide text-slate-500 mr-1">
                      {isEditor
                        ? 'Viewer Access Governance (Live Toggles):'
                        : 'Allowed by Editor:'}
                    </span>
                    {renderPermissionPills(perms, isEditor, (key) => void togglePermission(key))}
                  </div>
                </div>
              )}

              {/* TAB 1: EDITOR SHARE THIS PC */}
              {isEditor && tab === 'host' && (
                <div className="space-y-4">
                  <div className="grid gap-4 lg:grid-cols-12">
                    {/* Arm Workstation Card */}
                    <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3.5 lg:col-span-7">
                      <h3 className="font-display text-sm font-extrabold text-slate-950">
                        1. Share This PC &amp; Choose What Viewer Can Access
                      </h3>
                      <p className="text-xs leading-relaxed text-slate-600">
                        Viewer (TOM) cannot see or control anything until you click{' '}
                        <strong>Share This PC</strong> below and pick what screen, window, or tab to
                        share. Choose allowed controls below:
                      </p>

                      {!(activeMode === 'host' && activeSession) && (
                        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
                          <div className="text-[11px] font-extrabold uppercase tracking-wide text-slate-600">
                            Viewer Permissions (Pre-Share Settings)
                          </div>
                          {renderPermissionPills(presetPerms, true, (key) =>
                            setPresetPerms((prev) => ({ ...prev, [key]: !prev[key] }))
                          )}
                        </div>
                      )}

                      {activeMode === 'host' && activeSession ? (
                        <div className="space-y-3">
                          <div className="relative overflow-hidden rounded-xl border border-slate-300 bg-slate-950 aspect-video">
                            <video
                              ref={hostVideoRef}
                              autoPlay
                              muted
                              playsInline
                              className="h-full w-full object-contain"
                            />
                            {remoteCursor && (
                              <div
                                className="pointer-events-none absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-rose-500 shadow-lg"
                                style={{
                                  left: `${remoteCursor.x * 100}%`,
                                  top: `${remoteCursor.y * 100}%`,
                                }}
                              />
                            )}
                          </div>
                          {receivedFiles.length > 0 && (
                            <div className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs">
                              <div className="font-bold text-blue-950 mb-1">
                                Files Received from Remote Controller:
                              </div>
                              <div className="flex flex-wrap gap-2">
                                {receivedFiles.map((rf, i) => (
                                  <a
                                    key={i}
                                    href={rf.url}
                                    download={rf.name}
                                    className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 font-bold text-blue-700 border border-blue-200"
                                  >
                                    <Download className="h-3.5 w-3.5" />
                                    {rf.name}
                                  </a>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void startHostSession()}
                          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-blue-700"
                        >
                          <Monitor className="h-4 w-4" />
                          Share This PC
                        </button>
                      )}
                    </div>

                    {/* Local Windows Companion Card */}
                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-3 lg:col-span-5">
                      <div className="flex items-center justify-between">
                        <h3 className="flex items-center gap-1.5 font-display text-sm font-extrabold text-slate-950">
                          <Terminal className="h-4 w-4 text-slate-700" />
                          2. Optional Windows OS Control
                        </h3>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                            companionConnected
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {companionConnected ? 'Linked' : 'Browser-Only'}
                        </span>
                      </div>

                      <p className="text-xs leading-relaxed text-slate-600">
                        Browsers block moving your Windows mouse/keyboard outside the tab. To allow
                        real OS control <strong>only while running on your PC</strong>, run{' '}
                        <code className="rounded bg-white px-1 py-0.5 font-mono text-[11px] border border-slate-200">
                          node companion/host-agent.mjs
                        </code>{' '}
                        and enter its Pairing Token below:
                      </p>

                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={companionToken}
                          onChange={(e) => setCompanionToken(e.target.value.toUpperCase())}
                          placeholder="8-char token"
                          className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-xs font-bold uppercase text-slate-950 outline-none focus:border-blue-600"
                        />
                        <button
                          type="button"
                          onClick={connectCompanion}
                          className="rounded-xl bg-slate-950 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-800"
                        >
                          Pair
                        </button>
                      </div>

                      {companionMsg && (
                        <p className="text-[11px] font-semibold text-slate-700">{companionMsg}</p>
                      )}

                      <a
                        href="/downloads/daysync-host-agent.mjs"
                        download="daysync-host-agent.mjs"
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-700 hover:underline"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Download daysync-host-agent.mjs
                      </a>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: VIEWER ACCESS REMOTE DESKTOP */}
              {!isEditor && tab === 'connect' && (
                <div className="space-y-4">
                  {activeMode === 'controller' && activeSession ? (
                    <div className="space-y-3">
                      {perms.screenOnly ? (
                        <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-2 text-xs font-bold text-amber-900">
                          Screen-Only Mode enabled by Editor — mouse, keyboard, and file controls are
                          paused.
                        </div>
                      ) : !hostCompanionLinked ? (
                        <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-2 text-xs font-bold text-amber-900">
                          Watch Mode: Host (JERRY) has not linked <strong>Windows OS Control</strong> (Step 2) yet — you can watch the live screen, and real Windows clicks/keyboard start as soon as Host pairs <code>start-host-agent.cmd</code>.
                        </div>
                      ) : (
                        <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2 text-xs font-bold text-emerald-900">
                          Windows OS Control Linked — clicks, dragging, scrolling, and typing are active on Host PC.
                        </div>
                      )}

                      {/* Live Remote Video Stage */}
                      <div
                        ref={remoteStageRef}
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (!interactiveAllowed || !perms.keyboardInput) return;
                          e.preventDefault();
                          sendControlEvent({
                            type: 'key_press',
                            key: e.key,
                            ctrlKey: e.ctrlKey,
                            altKey: e.altKey,
                            shiftKey: e.shiftKey,
                          });
                        }}
                        className="relative overflow-hidden rounded-2xl border-2 border-slate-800 bg-slate-950 outline-none focus:border-blue-500"
                      >
                        {transportMode === 'relay' && relayFrameUrl ? (
                          <img
                            src={relayFrameUrl}
                            alt="Remote desktop stream via Cloud Relay"
                            draggable={false}
                            {...buildRemoteSurfaceHandlers()}
                            className={`aspect-video w-full object-contain select-none ${
                              interactiveAllowed && perms.mouseControl
                                ? 'cursor-crosshair'
                                : 'cursor-default'
                            }`}
                          />
                        ) : (
                          <video
                            ref={remoteVideoRef}
                            autoPlay
                            muted
                            playsInline
                            {...buildRemoteSurfaceHandlers()}
                            className={`aspect-video w-full object-contain ${
                              interactiveAllowed && perms.mouseControl
                                ? 'cursor-crosshair'
                                : 'cursor-default'
                            }`}
                          />
                        )}

                        <button
                          type="button"
                          onClick={() => void remoteStageRef.current?.requestFullscreen().catch(() => {})}
                          className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-lg bg-slate-900/80 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-blue-600"
                        >
                          <Maximize2 className="h-3.5 w-3.5" />
                          Fullscreen
                        </button>
                      </div>

                      {/* Clipboard & File Transfer Controls */}
                      <div className="grid gap-3 md:grid-cols-2">
                        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
                          <div className="text-xs font-bold text-slate-800">
                            Clipboard Sync {(!interactiveAllowed || !perms.clipboardSync) && '(Disabled)'}
                          </div>
                          <div className="flex gap-2">
                            <input
                              type="text"
                              disabled={!interactiveAllowed || !perms.clipboardSync}
                              value={clipboardText}
                              onChange={(e) => setClipboardText(e.target.value)}
                              placeholder="Text to sync with host clipboard..."
                              className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs disabled:opacity-50"
                            />
                            <button
                              type="button"
                              disabled={!interactiveAllowed || !perms.clipboardSync}
                              onClick={() =>
                                sendControlEvent({ type: 'clipboard_set', text: clipboardText })
                              }
                              className="rounded-lg bg-slate-950 px-2.5 py-1.5 text-xs font-bold text-white disabled:opacity-50"
                            >
                              Push
                            </button>
                            <button
                              type="button"
                              disabled={!interactiveAllowed || !perms.clipboardSync}
                              onClick={() => sendControlEvent({ type: 'clipboard_get' })}
                              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 disabled:opacity-50"
                            >
                              Pull
                            </button>
                          </div>
                        </div>

                        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
                          <div className="text-xs font-bold text-slate-800">
                            P2P File Transfer {(!interactiveAllowed || !perms.fileTransfer) && '(Disabled)'}
                          </div>
                          <input
                            type="file"
                            disabled={!interactiveAllowed || !perms.fileTransfer}
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) void handleRemoteFileUpload(f);
                              e.target.value = '';
                            }}
                            className="block w-full text-xs text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-blue-600 file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-white disabled:opacity-50"
                          />
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          cleanupWebRtc();
                          setActiveSession(null);
                        }}
                        className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
                      >
                        Disconnect View
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {/* Join by Code */}
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          void joinRemoteSession(joinCodeInput);
                        }}
                        className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-4"
                      >
                        <input
                          type="text"
                          value={joinCodeInput}
                          onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                          placeholder="Enter 6-char Host Session Code (e.g. 8K2P9X)"
                          className="min-w-[240px] flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2 font-mono text-sm font-bold uppercase text-slate-950 outline-none focus:border-blue-600"
                        />
                        <button
                          type="submit"
                          className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-bold text-white hover:bg-blue-700"
                        >
                          Connect to Host PC
                        </button>
                      </form>

                      {/* Armed Sessions List */}
                      <div>
                        <h3 className="mb-2 text-xs font-extrabold uppercase tracking-wide text-slate-600">
                          Currently Armed Host Workstations ({sessions.length})
                        </h3>
                        {sessions.length === 0 ? (
                          <div className="rounded-2xl border border-dashed border-slate-300 py-10 text-center text-xs text-slate-500">
                            No PC is currently shared. Ask the Editor (JERRY) to click{' '}
                            <strong>Share This PC</strong> on the Editor page first, then click{' '}
                            <strong>Refresh</strong>.
                          </div>
                        ) : (
                          <div className="space-y-2">
                            {sessions.map((s) => (
                              <div
                                key={s.id}
                                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5"
                              >
                                <div className="text-xs">
                                  <div className="flex items-center gap-2">
                                    <span className="rounded bg-slate-950 px-2 py-0.5 font-mono font-bold text-amber-300">
                                      {s.sessionCode}
                                    </span>
                                    <span className="font-bold text-slate-950">
                                      Host: {s.hostUsername} ({s.hostRole})
                                    </span>
                                    <span className="rounded bg-emerald-100 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-800">
                                      {s.status}
                                    </span>
                                  </div>
                                  <div className="mt-1 text-[11px] text-slate-500">
                                    Started {s.createdAt}
                                  </div>
                                </div>

                                <button
                                  type="button"
                                  onClick={() => void joinRemoteSession(s.sessionCode)}
                                  className="rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-700"
                                >
                                  Connect
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: AUDIT LOG (Editor Only) */}
              {isEditor && tab === 'audit' && (
                <div className="overflow-x-auto rounded-2xl border border-slate-200">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-[11px] font-extrabold uppercase text-slate-600">
                      <tr>
                        <th className="px-4 py-2.5">Timestamp (UTC)</th>
                        <th className="px-4 py-2.5">Actor</th>
                        <th className="px-4 py-2.5">Event</th>
                        <th className="px-4 py-2.5">Details</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 bg-white">
                      {auditLogs.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="px-4 py-6 text-center text-slate-500">
                            No remote control events recorded yet.
                          </td>
                        </tr>
                      ) : (
                        auditLogs.map((log) => (
                          <tr key={log.id}>
                            <td className="whitespace-nowrap px-4 py-2 font-mono text-[11px] text-slate-600">
                              {log.createdAt}
                            </td>
                            <td className="whitespace-nowrap px-4 py-2 font-bold text-slate-900">
                              {log.actorUsername} ({log.actorRole})
                            </td>
                            <td className="whitespace-nowrap px-4 py-2">
                              <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-800">
                                {log.eventType}
                              </span>
                            </td>
                            <td className="px-4 py-2 text-slate-700">{log.details}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
