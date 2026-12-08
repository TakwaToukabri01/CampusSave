
import { useEffect, useState, useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Search, Store, Clock } from 'lucide-react'
import {
  getOffers,
  createOrder,
  getSurpriseBaskets,
  createSurpriseBasketOrder
} from '../../services/api'

const CATEGORIES = [
  'boulangerie',
  'restaurant',
  'cafeteria',
  'epicerie',
  'patisserie',
  'autre'
]

// Normalise les formats de réponse API
const extractList = (response) => {
  if (Array.isArray(response)) return response
  if (Array.isArray(response?.offers)) return response.offers
  if (Array.isArray(response?.baskets)) return response.baskets
  if (Array.isArray(response?.data)) return response.data
  return []
}

// Garantit que chaque élément dispose d'un identifiant utilisable
const normalizeItem = (item) => ({
  ...item,
  id: item.id || item.offerId || item.basketId || item._id || item.docId,
  quantity: Number(item.quantity ?? 0),
  remainingQuantity: Number(item.remainingQuantity ?? 0)
})

export default function Offers() {
  const [searchParams, setSearchParams] = useSearchParams()
  const merchantId = searchParams.get('merchant')

  const [activeTab, setActiveTab] = useState('offers')

  const [offers, setOffers] = useState([])
  const [baskets, setBaskets] = useState([])

  const [loading, setLoading] = useState(true)
  const [basketLoading, setBasketLoading] = useState(true)

  const [error, setError] = useState(false)
  const [basketError, setBasketError] = useState(false)

  const [q, setQ] = useState('')
  const [category, setCategory] = useState('')
  const [maxPrice, setMaxPrice] = useState('')

  const [reserving, setReserving] = useState(null)
  const [qty, setQty] = useState(1)
  const [msg, setMsg] = useState(null)
  const [busy, setBusy] = useState(false)

  const loadOffers = useCallback(async () => {
    setLoading(true)
    setError(false)

    try {
      const response = await getOffers()
      const list = extractList(response).map(normalizeItem)

      console.log('[OFFERS] Offres chargées:', list)

      setOffers(list)
    } catch (err) {
      console.error('[OFFERS] Chargement échoué:', err)
      setError(true)
    } finally {
      setLoading(false)
    }
  }, [])

  const loadBaskets = useCallback(async () => {
    setBasketLoading(true)
    setBasketError(false)

    try {
      const response = await getSurpriseBaskets()
      const list = extractList(response).map(normalizeItem)

      console.log('[BASKETS] Paniers chargés:', list)

      setBaskets(list)
    } catch (err) {
      console.error('[BASKETS] Chargement échoué:', err)
      setBasketError(true)
    } finally {
      setBasketLoading(false)
    }
  }, [])

  useEffect(() => {
    loadOffers()
    loadBaskets()
  }, [loadOffers, loadBaskets])

  const shownOffers = offers.filter((o) =>
    o.id &&
    (!merchantId || String(o.merchantId) === String(merchantId)) &&
    (
      ((o.title || '') + ' ' + (o.businessName || '') + ' ' + (o.description || ''))
        .toLowerCase()
        .includes(q.toLowerCase())
    ) &&
    (category === '' || (o.category || 'autre') === category) &&
    (maxPrice === '' || Number(o.price) <= Number(maxPrice))
  )

  const shownBaskets = baskets.filter((b) =>
    b.id &&
    (!merchantId || String(b.merchantId) === String(merchantId)) &&
    (
      ((b.title || '') + ' ' + (b.businessName || '') + ' ' + (b.description || ''))
        .toLowerCase()
        .includes(q.toLowerCase())
    ) &&
    (category === '' || (b.category || 'autre') === category) &&
    (maxPrice === '' || Number(b.discountedPrice) <= Number(maxPrice))
  )

  const startReserve = (type, item, available) => {
    if (!item.id) {
      setMsg({
        ok: false,
        text: 'Cette offre ne possède pas d’identifiant valide. Rechargez la page.'
      })
      return
    }

    if (available <= 0) {
      setMsg({
        ok: false,
        text: 'Cette offre est épuisée.'
      })
      return
    }

    setMsg(null)
    setQty(1)
    setReserving(`${type}:${item.id}`)
  }

  const confirm = async (item, type, available) => {
    if (busy) return

    if (!item.id) {
      setMsg({
        ok: false,
        text: 'Identifiant de l’offre manquant. Veuillez recharger la page.'
      })
      return
    }

    const requestedQty = Number(qty)

    if (
      !Number.isInteger(requestedQty) ||
      requestedQty <= 0 ||
      requestedQty > available
    ) {
      setMsg({
        ok: false,
        text: 'La quantité demandée est invalide ou indisponible.'
      })
      return
    }

    setBusy(true)
    setMsg(null)

    try {
      console.log('[RESERVATION] Élément:', item)
      console.log('[RESERVATION] ID Firestore transmis:', item.id)
      console.log('[RESERVATION] Quantité:', requestedQty)

      if (type === 'offer') {
        await createOrder({
          offerId: item.id,
          quantity: requestedQty
        })

        setOffers((list) =>
          list.map((o) =>
            o.id === item.id
              ? {
                  ...o,
                  quantity: Math.max(0, Number(o.quantity) - requestedQty),
                  isAvailable:
                    Number(o.quantity) - requestedQty > 0
                }
              : o
          )
        )
      } else {
        await createSurpriseBasketOrder({
          basketId: item.id,
          quantity: requestedQty
        })

        setBaskets((list) =>
          list.map((b) =>
            b.id === item.id
              ? {
                  ...b,
                  remainingQuantity: Math.max(
                    0,
                    Number(b.remainingQuantity) - requestedQty
                  )
                }
              : b
          )
        )
      }

      setReserving(null)
      setQty(1)

      setMsg({
        ok: true,
        text: `Réservation créée : ${requestedQty} × ${item.title || 'Article'}. En attente de validation du commerçant.`
      })

    } catch (err) {
      console.error('[RESERVATION] Erreur:', err)
      console.error('[RESERVATION] Réponse backend:', err.response?.data)

      setMsg({
        ok: false,
        text:
          err.response?.data?.error ||
          err.response?.data?.message ||
          err.message ||
          'Erreur inconnue lors de la réservation.'
      })

    } finally {
      setBusy(false)
    }
  }

  const renderReservation = (item, type, available, price) => {
    const reservationId = `${type}:${item.id}`

    if (!item.id) {
      return (
        <div className="badge badge-red">
          Identifiant d’offre invalide
        </div>
      )
    }

    if (available <= 0) {
      return (
        <button
          className="btn btn-ghost"
          disabled
          style={{ justifyContent: 'center' }}
        >
          Épuisé
        </button>
      )
    }

    if (reserving === reservationId) {
      return (
        <div style={{ display: 'grid', gap: 8 }}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <input
              className="input"
              type="number"
              min="1"
              max={available}
              style={{ width: 80 }}
              value={qty}
              disabled={busy}
              onChange={(e) => {
                const value = Number(e.target.value)

                setQty(
                  Math.max(
                    1,
                    Math.min(available, Number.isFinite(value) ? value : 1)
                  )
                )
              }}
            />

            <span className="stat-label">
              Total : <b>{(price * qty).toFixed(2)} DT</b>
            </span>
          </div>

          <div style={{ display: 'flex', gap: 8 }}>
            <button
              className="btn btn-primary"
              style={{ flex: 1, justifyContent: 'center' }}
              disabled={busy || qty < 1 || qty > available}
              onClick={() => confirm(item, type, available)}
            >
              {busy ? 'Réservation...' : 'Confirmer'}
            </button>

            <button
              className="btn btn-ghost"
              disabled={busy}
              onClick={() => {
                setReserving(null)
                setQty(1)
              }}
            >
              Annuler
            </button>
          </div>
        </div>
      )
    }

    return (
      <button
        className="btn btn-primary"
        style={{ justifyContent: 'center' }}
        disabled={busy}
        onClick={() => startReserve(type, item, available)}
      >
        Réserver
      </button>
    )
  }

  const renderOffers = () => {
    if (loading) {
      return <div className="card">Chargement des offres...</div>
    }

    if (error) {
      return (
        <div className="card" style={{ display: 'grid', gap: 12 }}>
          <div className="badge badge-red">
            Impossible de joindre le serveur.
          </div>

          <button className="btn btn-primary" onClick={loadOffers}>
            Réessayer
          </button>
        </div>
      )
    }

    if (shownOffers.length === 0) {
      return (
        <div className="card">
          Aucune offre trouvée pour ces critères.
        </div>
      )
    }

    return (
      <div
        className="grid"
        style={{
          gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))'
        }}
      >
        {shownOffers.map((o) => {
          const originalPrice = Number(o.originalPrice)
          const price = Number(o.price)
          const off =
            originalPrice > 0
              ? Math.round((1 - price / originalPrice) * 100)
              : 0

          const available = Math.max(0, Number(o.quantity) || 0)

          return (
            <div className="card stat-card" key={o.id}>
              {o.imageUrl && (
                <img
                  src={o.imageUrl}
                  alt={o.title || 'Offre'}
                  style={{
                    width: '100%',
                    height: 140,
                    objectFit: 'cover',
                    borderRadius: 10
                  }}
                />
              )}

              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span className="badge badge-orange">-{off}%</span>

                <span
                  className={
                    'badge ' +
                    (available > 0 ? 'badge-green' : 'badge-red')
                  }
                >
                  {available > 0
                    ? `${available} restant(s)`
                    : 'Épuisé'}
                </span>
              </div>

              <h3>{o.title}</h3>

              <div className="stat-label" style={{ display: 'flex', gap: 6 }}>
                <Store size={15} />
                {o.businessName || 'Commerce'} · {o.category || 'autre'}
              </div>

              <div>
                <span
                  style={{
                    fontSize: '1.6rem',
                    fontWeight: 800,
                    color: 'var(--primary)'
                  }}
                >
                  {price.toFixed(2)} DT
                </span>{' '}
                <s className="stat-label">
                  {originalPrice.toFixed(2)} DT
                </s>
              </div>

              {o.pickupStart && o.pickupEnd && (
                <div className="stat-label" style={{ display: 'flex', gap: 6 }}>
                  <Clock size={15} />
                  Récupération : {o.pickupStart}–{o.pickupEnd}
                </div>
              )}

              {o.expirationDate && (
                <div className="stat-label">
                  À récupérer avant le {o.expirationDate}
                </div>
              )}

              {renderReservation(o, 'offer', available, price)}
            </div>
          )
        })}
      </div>
    )
  }

  const renderBaskets = () => {
    if (basketLoading) {
      return <div className="card">Chargement des paniers surprises...</div>
    }

    if (basketError) {
      return (
        <div className="card" style={{ display: 'grid', gap: 12 }}>
          <div className="badge badge-red">
            Impossible de récupérer les paniers surprises.
          </div>

          <button className="btn btn-primary" onClick={loadBaskets}>
            Réessayer
          </button>
        </div>
      )
    }

    if (shownBaskets.length === 0) {
      return (
        <div className="card">
          Aucun panier surprise disponible pour ces critères.
        </div>
      )
    }

    return (
      <div
        className="grid"
        style={{
          gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))'
        }}
      >
        {shownBaskets.map((b) => {
          const originalPrice = Number(b.originalPrice)
          const price = Number(b.discountedPrice)

          const off =
            originalPrice > 0
              ? Math.round((1 - price / originalPrice) * 100)
              : 0

          const available = Math.max(
            0,
            Number(b.remainingQuantity) || 0
          )

          return (
            <div className="card stat-card" key={b.id}>
              {b.imageUrl && (
                <img
                  src={b.imageUrl}
                  alt={b.title || 'Panier surprise'}
                  style={{
                    width: '100%',
                    height: 140,
                    objectFit: 'cover',
                    borderRadius: 10
                  }}
                />
              )}

              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span className="badge badge-orange">-{off}%</span>

                <span
                  className={
                    'badge ' +
                    (available > 0 ? 'badge-green' : 'badge-red')
                  }
                >
                  {available > 0
                    ? `${available} restant(s)`
                    : 'Épuisé'}
                </span>
              </div>

              <h3>{b.title}</h3>

              {b.description && (
                <p className="stat-label">{b.description}</p>
              )}

              <div className="stat-label" style={{ display: 'flex', gap: 6 }}>
                <Store size={15} />
                {b.businessName || 'Commerce'} · {b.category || 'autre'}
              </div>

              <div>
                <span
                  style={{
                    fontSize: '1.6rem',
                    fontWeight: 800,
                    color: 'var(--primary)'
                  }}
                >
                  {price.toFixed(2)} DT
                </span>{' '}
                <s className="stat-label">
                  {originalPrice.toFixed(2)} DT
                </s>
              </div>

              {b.pickupStart && b.pickupEnd && (
                <div className="stat-label" style={{ display: 'flex', gap: 6 }}>
                  <Clock size={15} />
                  Retrait : {b.pickupStart}–{b.pickupEnd}
                </div>
              )}

              {renderReservation(
                b,
                'basket',
                available,
                price
              )}
            </div>
          )
        })}
      </div>
    )
  }

  const currentCount =
    activeTab === 'offers'
      ? shownOffers.length
      : shownBaskets.length

  return (
    <>
      <div className="page-header">
        <div>
          <h1>
            {merchantId
              ? 'Offres du commerce sélectionné'
              : 'Offres du moment'}
          </h1>

          <p>{currentCount} élément(s)</p>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <div style={{ position: 'relative' }}>
            <Search
              size={17}
              style={{
                position: 'absolute',
                left: 14,
                top: 14,
                color: 'var(--muted)'
              }}
            />

            <input
              className="input"
              style={{ paddingLeft: 40, width: 240 }}
              placeholder="Produit ou commerce..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>

          <select
            className="input"
            style={{ width: 160 }}
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="">Toutes catégories</option>

            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <input
            className="input"
            style={{ width: 130 }}
            type="number"
            min="0"
            placeholder="Prix max"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
          />
        </div>
      </div>

      {merchantId && (
        <div
          className="card"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            marginBottom: 20
          }}
        >
          <span>
            Vous consultez les offres de ce commerce uniquement.
          </span>

          <button
            className="btn btn-ghost"
            onClick={() => setSearchParams({})}
          >
            Voir tous les commerces
          </button>
        </div>
      )}

      <div style={{ display: 'flex', gap: 10, marginBottom: 20, flexWrap: 'wrap' }}>
        <button
          className={`btn ${activeTab === 'offers' ? 'btn-primary' : 'btn-ghost'}`}
          onClick={() => {
            setActiveTab('offers')
            setReserving(null)
            setMsg(null)
          }}
        >
          Offres classiques
        </button>

        <button
          className={`btn ${activeTab === 'baskets' ? 'btn-primary' : 'btn-ghost'}`}
          onClick={() => {
            setActiveTab('baskets')
            setReserving(null)
            setMsg(null)
          }}
        >
          Paniers surprises
        </button>
      </div>

      {msg && (
        <div
          className={'badge ' + (msg.ok ? 'badge-green' : 'badge-red')}
          style={{ marginBottom: 16 }}
        >
          {msg.text}
        </div>
      )}

      {activeTab === 'offers'
        ? renderOffers()
        : renderBaskets()}
    </>
  )
}
