
import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  CheckCircle,
  Clock,
  XCircle,
  AlertCircle,
  RefreshCw,
  ShoppingBag,
  ShieldCheck,
} from 'lucide-react'
import { getPaymentStatus } from '../../services/api'

export default function PaymentSuccess() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()

  const orderId = searchParams.get('orderId')
  const orderType = searchParams.get('orderType') || 'classic'

  const [status, setStatus] = useState('checking')
  const [attempts, setAttempts] = useState(0)
  const [retryCount, setRetryCount] = useState(0)
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (!orderId) {
      setStatus('invalid')
      return
    }

    let active = true
    let timer
    let currentAttempt = 0

    const checkPayment = async () => {
      if (!active) return

      try {
        currentAttempt += 1
        setAttempts(currentAttempt)

        const result = await getPaymentStatus(orderId, orderType)

        if (!active) return

        const paymentStatus =
          result?.paymentStatus || result?.order?.paymentStatus

        if (paymentStatus === 'paid') {
          setStatus('paid')
          return
        }

        if (
          ['cancelled', 'rejected', 'failed'].includes(
            String(paymentStatus).toLowerCase()
          )
        ) {
          setStatus('failed')
          setMessage('Le paiement n’a pas été validé.')
          return
        }

        if (currentAttempt >= 20) {
          setStatus('timeout')
          return
        }

        timer = setTimeout(checkPayment, 3000)
      } catch (error) {
        if (!active) return

        console.error('Erreur vérification paiement:', error)
        setStatus('error')
        setMessage(
          error.response?.data?.message ||
          'Impossible de vérifier le paiement pour le moment.'
        )
      }
    }

    setStatus('checking')
    setAttempts(0)
    setMessage('')
    checkPayment()

    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [orderId, orderType, retryCount])

  const retry = () => {
    setStatus('checking')
    setAttempts(0)
    setMessage('')
    setRetryCount(previous => previous + 1)
  }

  const statusConfig = {
    checking: {
      label: 'Vérification en cours',
      badge: 'badge-orange',
      icon: Clock,
      description:
        'Nous vérifions votre paiement auprès de DHMAD. Cette opération peut prendre quelques instants.',
    },
    paid: {
      label: 'Paiement confirmé',
      badge: 'badge-green',
      icon: CheckCircle,
      description:
        'Votre paiement a été effectué avec succès. Votre réservation est maintenant réglée.',
    },
    failed: {
      label: 'Paiement non confirmé',
      badge: 'badge-red',
      icon: XCircle,
      description: message || 'Le paiement n’a pas abouti.',
    },
    timeout: {
      label: 'Confirmation en attente',
      badge: 'badge-orange',
      icon: Clock,
      description:
        'La confirmation prend plus de temps que prévu. Vous pouvez vérifier à nouveau le statut.',
    },
    error: {
      label: 'Erreur de vérification',
      badge: 'badge-red',
      icon: AlertCircle,
      description: message || 'Une erreur est survenue.',
    },
    invalid: {
      label: 'Commande introuvable',
      badge: 'badge-red',
      icon: AlertCircle,
      description: 'Les informations de cette transaction sont incomplètes.',
    },
  }

  const current = statusConfig[status] || statusConfig.checking
  const StatusIcon = current.icon

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Confirmation du paiement</h1>
          <p>Suivi de votre transaction CampusSave</p>
        </div>

        <button
          className="btn btn-secondary"
          onClick={() => navigate('/student/orders')}
        >
          <ShoppingBag size={16} />
          Mes commandes
        </button>
      </div>

      <div
        className="card"
        style={{
          maxWidth: 760,
          margin: '30px auto',
          padding: 30,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 16,
            paddingBottom: 24,
            borderBottom: '1px solid var(--border)',
          }}
        >
          <div
            style={{
              width: 54,
              height: 54,
              minWidth: 54,
              borderRadius: 14,
              display: 'grid',
              placeItems: 'center',
              background: 'var(--surface)',
              color: 'var(--primary)',
            }}
          >
            <StatusIcon size={29} />
          </div>

          <div style={{ flex: 1 }}>
            <h2 style={{ margin: '0 0 7px', fontSize: 20 }}>
              {current.label}
            </h2>

            <span className={`badge ${current.badge}`}>
              {current.label}
            </span>
          </div>
        </div>

        <div style={{ padding: '24px 0' }}>
          <p style={{ color: 'var(--muted)', lineHeight: 1.7, margin: 0 }}>
            {current.description}
          </p>

          {status === 'checking' && (
            <div style={{ marginTop: 20 }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: 13,
                  color: 'var(--muted)',
                  marginBottom: 8,
                }}
              >
                <span>Vérification automatique</span>
                <span>{attempts}/20</span>
              </div>

              <div
                style={{
                  height: 6,
                  background: 'var(--border)',
                  borderRadius: 10,
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    height: '100%',
                    width: `${Math.min(attempts * 5, 100)}%`,
                    background: 'var(--primary)',
                    borderRadius: 10,
                    transition: 'width 0.3s',
                  }}
                />
              </div>
            </div>
          )}

          {status === 'paid' && (
            <div
              className="badge badge-green"
              style={{ marginTop: 20, padding: 12 }}
            >
              <CheckCircle size={16} />
              Transaction validée par DHMAD
            </div>
          )}
        </div>

        <div
          style={{
            background: 'var(--surface)',
            borderRadius: 10,
            padding: 18,
            display: 'grid',
            gap: 15,
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              gap: 12,
              flexWrap: 'wrap',
            }}
          >
            <span style={{ color: 'var(--muted)' }}>
              Référence de commande
            </span>
            <strong style={{ wordBreak: 'break-all' }}>
              {orderId || '—'}
            </strong>
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              gap: 12,
            }}
          >
            <span style={{ color: 'var(--muted)' }}>
              Type de réservation
            </span>
            <strong>
              {orderType === 'surprise'
                ? 'Panier surprise'
                : 'Offre classique'}
            </strong>
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              gap: 12,
            }}
          >
            <span style={{ color: 'var(--muted)' }}>
              Moyen de paiement
            </span>
            <strong>DHMAD</strong>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            gap: 10,
            flexWrap: 'wrap',
            marginTop: 24,
          }}
        >
          {status === 'paid' ? (
            <button
              className="btn btn-primary"
              onClick={() => navigate('/student/orders')}
            >
              <ShoppingBag size={16} />
              Voir mes commandes
            </button>
          ) : status === 'checking' ? (
            <button className="btn btn-secondary" disabled>
              <RefreshCw size={15} className="animate-spin" />
              Vérification...
            </button>
          ) : status !== 'invalid' ? (
            <button className="btn btn-primary" onClick={retry}>
              <RefreshCw size={16} />
              Vérifier à nouveau
            </button>
          ) : null}

          <button
            className="btn btn-secondary"
            onClick={() => navigate('/student/orders')}
          >
            Retour aux commandes
          </button>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            marginTop: 24,
            paddingTop: 16,
            borderTop: '1px solid var(--border)',
            color: 'var(--muted)',
            fontSize: 12,
          }}
        >
          <ShieldCheck size={15} />
          Paiement sécurisé via DHMAD
        </div>
      </div>
    </>
  )
}
