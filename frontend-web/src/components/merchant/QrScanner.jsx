import { useEffect, useRef, useState, useId } from 'react';
import { createPortal } from 'react-dom';
import { Html5Qrcode } from 'html5-qrcode';
import {
  ScanLine,
  ShieldCheck,
  X,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from 'lucide-react';

const SUCCESS_DELAY_MS = 1400; // temps d'affichage de l'écran de succès
const ERROR_COOLDOWN_MS = 2500; // pause après un échec, pour ne pas renvoyer le même QR en boucle

// Message lisible à partir d'une erreur Axios, d'une erreur caméra ou d'un texte
function getErrorMessage(error) {
  const data = error?.response?.data;
  if (data?.error) return data.error; // format du backend : { error: "..." }
  if (data?.message) return data.message;

  const raw = typeof error === 'string' ? error : error?.message || '';

  if (error?.name === 'NotAllowedError' || /permission|denied/i.test(raw)) {
    return "L'accès à la caméra est refusé. Autorisez la caméra dans le navigateur, puis rouvrez le scanner.";
  }
  if (error?.name === 'NotFoundError' || /aucune caméra|no camera/i.test(raw)) {
    return 'Aucune caméra détectée sur cet appareil.';
  }
  return raw || 'La validation du QR code a échoué.';
}

async function stopAndClear(instance) {
  if (!instance) return;
  try {
    if (instance.isScanning) await instance.stop();
  } catch (error) {
    console.debug('[QR] Arrêt caméra:', error?.message);
  }
  try {
    await instance.clear();
  } catch (error) {
    console.debug('[QR] Nettoyage:', error?.message);
  }
}

export default function QrScanner({ onScan, onClose }) {
  const generatedId = useId();
  const readerId = `qr-reader-${generatedId.replace(/:/g, '')}`;

  const scannerRef = useRef(null);
  const startPromiseRef = useRef(null);
  const processingRef = useRef(false);
  const successRef = useRef(false);
  const cancelledRef = useRef(false);
  const cooldownUntilRef = useRef(0);
  const onScanRef = useRef(onScan);
  const onCloseRef = useRef(onClose);

  // initializing | scanning | processing | success | error | camera-error
  const [status, setStatus] = useState('initializing');
  const [message, setMessage] = useState('');

  useEffect(() => {
    onScanRef.current = onScan;
    onCloseRef.current = onClose;
  }, [onScan, onClose]);

  // Bloque le défilement de la page derrière la modale + fermeture avec Échap
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event) => {
      if (event.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let cancelled = false;
    let scanner = null;

    cancelledRef.current = false;

    const onDecoded = async (decodedText) => {
        console.log('[QR] Code détecté :', decodedText);
      if (
        cancelled ||
        cancelledRef.current ||
        processingRef.current ||
        successRef.current ||
        Date.now() < cooldownUntilRef.current
      ) {
        return;
      }

      processingRef.current = true;
      setStatus('processing');
      setMessage('Vérification de la commande...');

      try {
        if (typeof onScanRef.current !== 'function') {
          throw new Error('Service de validation indisponible.');
        }

        await onScanRef.current(decodedText); // validation par le backend
        if (cancelled) return;

        successRef.current = true;
        setStatus('success');
        setMessage('Le retrait de la commande est enregistré.');
        await stopAndClear(scanner);

        setTimeout(() => {
          if (!cancelledRef.current) onCloseRef.current?.();
        }, SUCCESS_DELAY_MS);
      } catch (error) {
        console.error('[QR] Validation échouée:', error);
        if (!cancelled) {
          setStatus('error');
          setMessage(getErrorMessage(error));
        }
        cooldownUntilRef.current = Date.now() + ERROR_COOLDOWN_MS;
        processingRef.current = false;
      }
    };

    const initializeScanner = async () => {
      const container = document.getElementById(readerId);
      if (!container || cancelled) return;

      try {
        container.innerHTML = '';
        scanner = new Html5Qrcode(readerId, { verbose: false });
        scannerRef.current = scanner;

        const config = {
          fps: 10,
          aspectRatio: 1,
          // même taille que le cadre dessiné en CSS (70 % du côté)
          qrbox: (width, height) => {
            const size = Math.max(60, Math.floor(Math.min(width, height) * 0.7));
            return { width: size, height: size };
          },
        };

        try {
          startPromiseRef.current = scanner.start(
            { facingMode: 'environment' },
            config,
            onDecoded,
            () => {} // pas de QR dans l'image : situation normale
          );
          await startPromiseRef.current;
        } catch (environmentError) {
          if (cancelled) return;
          console.warn('[QR] Caméra arrière indisponible:', environmentError);

          const cameras = await Html5Qrcode.getCameras();
          if (!cameras?.length) throw new Error('Aucune caméra disponible sur cet appareil.');

          const backCamera =
            cameras.find((camera) =>
              /back|rear|environment|arrière|externe/i.test(camera.label)
            ) || cameras[cameras.length - 1];

          startPromiseRef.current = scanner.start(backCamera.id, config, onDecoded, () => {});
          await startPromiseRef.current;
        }

        if (cancelled) {
          await stopAndClear(scanner);
          return;
        }
        setStatus('scanning');
        setMessage('');
      } catch (error) {
        console.error('[QR] Erreur initialisation:', error);
        if (!cancelled) {
          setStatus('camera-error');
          setMessage(getErrorMessage(error));
        }
      }
    };

    // Petit délai : évite une double initialisation avec React StrictMode en développement
    const initTimer = setTimeout(() => {
      if (!cancelled) initializeScanner();
    }, 120);

    return () => {
      cancelled = true;
      cancelledRef.current = true;
      clearTimeout(initTimer);

      const current = scannerRef.current;
      scannerRef.current = null;

      if (current) {
        Promise.resolve(startPromiseRef.current)
          .catch(() => {})
          .then(() => stopAndClear(current));
      }
    };
  }, [readerId]);

  const handleClose = async () => {
    const scanner = scannerRef.current;
    scannerRef.current = null;
    await stopAndClear(scanner);
    onCloseRef.current?.();
  };

  const showCamera = status !== 'success' && status !== 'camera-error';

  const statusText =
    message ||
    (status === 'initializing'
      ? 'Démarrage de la caméra...'
      : 'Caméra active, prête à scanner.');

  return createPortal(
    <div className="qrs-overlay" role="dialog" aria-modal="true" aria-labelledby="qrs-title">
      <div className="qrs-card">
        <header className="qrs-header">
          <span className="qrs-header-icon" aria-hidden="true">
            <ScanLine size={22} />
          </span>
          <div className="qrs-header-text">
            <h2 id="qrs-title">Scanner une commande</h2>
            <p>Validation du retrait</p>
          </div>
          <button type="button" className="qrs-close" onClick={handleClose} aria-label="Fermer le scanner">
            <X size={20} />
          </button>
        </header>

        <div className="qrs-body">
          {/* Caméra : reste montée pour ne pas être recréée ; masquée après succès ou erreur caméra */}
          <div className={`qrs-frame ${showCamera ? '' : 'qrs-hidden'}`}>
            <div id={readerId} className="qrs-reader" />
            <div className="qrs-guide" aria-hidden="true">
              <span className="qrs-corner qrs-tl" />
              <span className="qrs-corner qrs-tr" />
              <span className="qrs-corner qrs-bl" />
              <span className="qrs-corner qrs-br" />
              {status === 'scanning' && <span className="qrs-line" />}
            </div>
          </div>

          {status === 'success' && (
            <div className="qrs-result qrs-result-success" role="status">
              <span className="qrs-result-icon">
                <CheckCircle2 size={44} />
              </span>
              <strong>Commande validée</strong>
              <p>{message}</p>
            </div>
          )}

          {status === 'camera-error' && (
            <div className="qrs-result qrs-result-error" role="alert">
              <span className="qrs-result-icon">
                <AlertCircle size={44} />
              </span>
              <strong>Caméra indisponible</strong>
              <p>{message}</p>
            </div>
          )}

          {showCamera && (
            <>
              <p className="qrs-hint">Placez le QR code de l'étudiant dans le cadre.</p>
              <div className={`qrs-status qrs-status-${status}`} role="status" aria-live="polite">
                {status === 'error' ? (
                  <AlertCircle size={18} />
                ) : status === 'processing' || status === 'initializing' ? (
                  <Loader2 size={18} className="qrs-spin" />
                ) : (
                  <span className="qrs-dot" />
                )}
                <span>{statusText}</span>
              </div>
            </>
          )}

          {status !== 'success' && (
            <button type="button" className="qrs-cancel" onClick={handleClose}>
              {status === 'camera-error' ? 'Fermer' : 'Annuler'}
            </button>
          )}

          <p className="qrs-footer">
            <ShieldCheck size={14} />
            Chaque QR code est vérifié par le serveur et ne peut être utilisé qu'une fois.
          </p>
        </div>
      </div>

      <style>{`
        .qrs-overlay {
          position: fixed; inset: 0; z-index: 9999;
          display: flex; align-items: center; justify-content: center;
          padding: 16px;
          background: rgba(10, 30, 20, 0.6);
          backdrop-filter: blur(4px);
          font-family: inherit;
        }
        .qrs-card {
          width: 100%; max-width: 420px; max-height: calc(100vh - 32px);
          overflow-y: auto;
          background: #ffffff; border-radius: 24px;
          box-shadow: 0 24px 60px rgba(8, 32, 20, 0.35);
          color: #0f2a1f;
        }
        .qrs-card *, .qrs-card *::before, .qrs-card *::after { box-sizing: border-box; }
        .qrs-card h2, .qrs-card p { margin: 0; }

        .qrs-header {
          display: flex; align-items: center; gap: 12px;
          padding: 18px 20px; border-bottom: 1px solid #eef1ee;
        }
        .qrs-header-icon {
          display: flex; align-items: center; justify-content: center; flex-shrink: 0;
          width: 44px; height: 44px; border-radius: 14px;
          background: #e3f3ea; color: #15704a;
        }
        .qrs-header-text { flex: 1; min-width: 0; }
        .qrs-header-text h2 { font-size: 18px; font-weight: 700; line-height: 1.2; }
        .qrs-header-text p { margin-top: 2px; font-size: 13px; color: #6b7a72; }
        .qrs-close {
          display: flex; align-items: center; justify-content: center; flex-shrink: 0;
          width: 40px; height: 40px; border: 0; border-radius: 12px; cursor: pointer;
          background: #f1f3f1; color: #46554d; transition: background .15s;
        }
        .qrs-close:hover { background: #e4e8e5; }

        .qrs-body { padding: 20px; }

        .qrs-frame {
          position: relative; width: 100%; aspect-ratio: 1;
          border-radius: 20px; overflow: hidden; background: #0c1a13;
        }
        .qrs-hidden { display: none; }
        .qrs-reader { position: absolute; inset: 0; }
        .qrs-reader video {
          display: block !important; width: 100% !important; height: 100% !important;
          object-fit: cover !important;
        }
        .qrs-reader canvas { display: none !important; }
        .qrs-reader #qr-shaded-region { display: none !important; }
        .qrs-reader > div { border: 0 !important; }

        .qrs-guide {
          position: absolute; top: 50%; left: 50%;
          width: 70%; aspect-ratio: 1; transform: translate(-50%, -50%);
          border-radius: 18px; pointer-events: none;
          box-shadow: 0 0 0 9999px rgba(8, 24, 16, 0.55);
        }
        .qrs-corner { position: absolute; width: 30px; height: 30px; border: 0 solid #ffffff; }
        .qrs-tl { top: 0; left: 0; border-top-width: 4px; border-left-width: 4px; border-top-left-radius: 18px; }
        .qrs-tr { top: 0; right: 0; border-top-width: 4px; border-right-width: 4px; border-top-right-radius: 18px; }
        .qrs-bl { bottom: 0; left: 0; border-bottom-width: 4px; border-left-width: 4px; border-bottom-left-radius: 18px; }
        .qrs-br { bottom: 0; right: 0; border-bottom-width: 4px; border-right-width: 4px; border-bottom-right-radius: 18px; }
        .qrs-line {
          position: absolute; left: 8%; right: 8%; top: 6%; height: 3px; border-radius: 3px;
          background: #3ddc84; box-shadow: 0 0 12px 2px rgba(61, 220, 132, 0.7);
          animation: qrs-sweep 2.2s ease-in-out infinite alternate;
        }
        @keyframes qrs-sweep { from { top: 6%; } to { top: 94%; } }

        .qrs-hint { margin-top: 16px; text-align: center; font-size: 14px; font-weight: 600; }

        .qrs-status {
          display: flex; align-items: center; gap: 10px;
          margin-top: 12px; padding: 12px 14px; border-radius: 14px;
          font-size: 14px; line-height: 1.35;
          background: #f4f6f4; color: #46554d;
        }
        .qrs-status svg { flex-shrink: 0; }
        .qrs-status-scanning { background: #e9f6ee; color: #15704a; }
        .qrs-status-processing { background: #fff4e5; color: #9a5b00; }
        .qrs-status-error { background: #fdecea; color: #b3261e; }
        .qrs-dot {
          width: 10px; height: 10px; flex-shrink: 0; border-radius: 50%;
          background: #1fa463; animation: qrs-pulse 1.6s ease-in-out infinite;
        }
        @keyframes qrs-pulse { 0%, 100% { opacity: 1; } 50% { opacity: .35; } }
        .qrs-spin { animation: qrs-rotate 1s linear infinite; }
        @keyframes qrs-rotate { to { transform: rotate(360deg); } }

        .qrs-result {
          display: flex; flex-direction: column; align-items: center; gap: 6px;
          padding: 28px 16px; border-radius: 20px; text-align: center;
        }
        .qrs-result strong { font-size: 20px; }
        .qrs-result p { font-size: 14px; max-width: 30ch; }
        .qrs-result-success { background: #e9f6ee; color: #15704a; }
        .qrs-result-error { background: #fdecea; color: #b3261e; }
        .qrs-result-icon { display: flex; margin-bottom: 4px; }

        .qrs-cancel {
          width: 100%; margin-top: 16px; padding: 13px;
          border: 1px solid #d9dfda; border-radius: 14px; cursor: pointer;
          background: #ffffff; color: #1f3a2d;
          font: inherit; font-size: 14px; font-weight: 600; transition: background .15s;
        }
        .qrs-cancel:hover { background: #f4f6f4; }
        .qrs-close:focus-visible, .qrs-cancel:focus-visible { outline: 3px solid #1fa463; outline-offset: 2px; }

        .qrs-footer {
          display: flex; align-items: center; justify-content: center; gap: 6px;
          margin-top: 14px; font-size: 12px; color: #8a978f; text-align: center;
        }
        .qrs-footer svg { flex-shrink: 0; }

        @media (max-width: 480px) {
          .qrs-overlay { padding: 8px; align-items: flex-end; }
          .qrs-card { border-radius: 24px 24px 16px 16px; }
        }
        @media (prefers-reduced-motion: reduce) {
          .qrs-line, .qrs-dot, .qrs-spin { animation: none; }
        }
      `}</style>
    </div>,
    document.body
  );
}
