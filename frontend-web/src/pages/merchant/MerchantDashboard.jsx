
console.log('MERCHANT DASHBOARD FILE LOADED');

import { useEffect, useState, useCallback } from 'react';
import {
  ShoppingBag,
  Wallet,
  Tag,
  Clock,
  Bell,
  CheckCheck,
  ScanLine,
  X,
} from 'lucide-react';

import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';

import {
  getMerchantOrders,
  getOffers,
  getNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  validateQr,
} from '../../services/api';

import { useAuth } from '../../context/AuthContext';
import QrScanner from '../../components/merchant/QrScanner';

export default function MerchantDashboard() {
  const { user } = useAuth();

  const [orders, setOrders] = useState([]);
  const [activeOffers, setActiveOffers] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showNotifications, setShowNotifications] = useState(false);

  const [showScanner, setShowScanner] = useState(false);
  const [qrSuccessMessage, setQrSuccessMessage] = useState('');

  // Chargement commandes et offres
  const load = useCallback(
    async ({ silent = false } = {}) => {
      if (!user) {
        setLoading(false);
        return;
      }

      if (!silent) setLoading(true);
      setError(false);

      try {
        const [list, offers] = await Promise.all([
          getMerchantOrders(),
          getOffers(),
        ]);

        setOrders(Array.isArray(list) ? list : []);

        setActiveOffers(
          Array.isArray(offers)
            ? offers.filter(
                (offer) =>
                  offer.merchantId === user.uid &&
                  Number(offer.quantity) > 0
              ).length
            : 0
        );
      } catch (err) {
        console.error(
          'Erreur chargement dashboard:',
          err.response?.data || err
        );
        setError(true);
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [user]
  );

  // Chargement notifications
  const loadNotifications = useCallback(async () => {
    try {
      const data = await getNotifications();

      setNotifications(
        Array.isArray(data?.notifications)
          ? data.notifications
          : []
      );

      setUnreadCount(Number(data?.unreadCount || 0));
    } catch (err) {
      console.error(
        'Erreur notifications:',
        err.response?.data || err
      );
    }
  }, []);

  // Validation QR
  const handleQrScan = useCallback(
    async (token) => {
      if (!token) {
        throw new Error('Le QR code ne contient aucun token.');
      }

      try {
        const result = await validateQr(token);

        setQrSuccessMessage(
          result?.message || 'Commande validée avec succès.'
        );

        // Fermer le scanner
        setShowScanner(false);

        // Actualiser les données sans loader global
        await Promise.all([
          load({ silent: true }),
          loadNotifications(),
        ]);

        return result;
      } catch (err) {
        console.error(
          'Erreur validation QR:',
          err.response?.data || err
        );

        throw err;
      }
    },
    [load, loadNotifications]
  );

  // Initialisation dashboard
  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }

    load();
    loadNotifications();

    const interval = setInterval(() => {
      loadNotifications();
    }, 15000);

    return () => clearInterval(interval);
  }, [user, load, loadNotifications]);

  // Marquer notification comme lue
  const handleMarkRead = async (notificationId) => {
    try {
      await markNotificationRead(notificationId);
      await loadNotifications();
    } catch (err) {
      console.error(
        'Erreur lecture notification:',
        err.response?.data || err
      );
    }
  };

  // Marquer toutes les notifications comme lues
  const handleMarkAllRead = async () => {
    try {
      await markAllNotificationsRead();
      await loadNotifications();
    } catch (err) {
      console.error(
        'Erreur marquage notifications:',
        err.response?.data || err
      );
    }
  };

  // Statistiques
  const valid = orders.filter(
    (order) => order.status !== 'cancelled'
  );

  const revenue = valid.reduce(
    (sum, order) =>
      sum + Number(order.totalPrice || 0),
    0
  );

  const pending = orders.filter(
    (order) => order.status === 'pending'
  ).length;

  // Graphique 7 derniers jours
  const days = [...Array(7)].map((_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));

    return {
      key: [
        d.getFullYear(),
        String(d.getMonth() + 1).padStart(2, '0'),
        String(d.getDate()).padStart(2, '0'),
      ].join('-'),
      jour: d.toLocaleDateString('fr-FR', {
        weekday: 'short',
      }),
      commandes: 0,
    };
  });

  valid.forEach((order) => {
    const orderDate = String(order.createdAt || '').slice(0, 10);
    const day = days.find((item) => item.key === orderDate);

    if (day) day.commandes++;
  });

  const stats = [
    {
      label: 'Commandes reçues',
      value: valid.length,
      icon: ShoppingBag,
      color: '',
    },
    {
      label: "Chiffre d'affaires",
      value: revenue.toFixed(2) + ' DT',
      icon: Wallet,
      color: 'orange',
    },
    {
      label: 'Offres actives',
      value: activeOffers,
      icon: Tag,
      color: '',
    },
    {
      label: 'En attente',
      value: pending,
      icon: Clock,
      color: 'red',
    },
  ];

  return (
    <>
      {/* HEADER */}
      <div
        className="page-header"
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 16,
          flexWrap: 'wrap',
          position: 'relative',
          zIndex: 1001,
        }}
      >
        <div>
          <h1>Tableau de bord</h1>
          <p>Activité de votre commerce</p>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <button
            onClick={() => {
              setQrSuccessMessage('');
              setShowScanner(true);
            }}
            aria-label="Scanner une commande"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 9,
              padding: '12px 18px',
              border: 'none',
              borderRadius: 12,
              background: '#168653',
              color: '#fff',
              fontWeight: 600,
              fontSize: 14,
              cursor: 'pointer',
              boxShadow: '0 3px 10px rgba(22,134,83,0.18)',
              whiteSpace: 'nowrap',
            }}
          >
            <ScanLine size={18} />
            Scanner une commande
          </button>

          <button
            onClick={() =>
              setShowNotifications((value) => !value)
            }
            aria-label="Afficher les notifications"
            style={{
              position: 'relative',
              border: '1px solid #e5e7eb',
              background: '#fff',
              borderRadius: 12,
              width: 46,
              height: 46,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              color: '#333',
              flexShrink: 0,
            }}
          >
            <Bell size={22} />

            {unreadCount > 0 && (
              <span
                style={{
                  position: 'absolute',
                  top: -6,
                  right: -6,
                  background: '#e53935',
                  color: '#fff',
                  borderRadius: 20,
                  minWidth: 19,
                  height: 19,
                  padding: '0 4px',
                  fontSize: 11,
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* SCANNER QR */}
      {showScanner && (
        <QrScanner
          onScan={handleQrScan}
          onClose={() => setShowScanner(false)}
        />
      )}

      {/* MESSAGE SUCCÈS */}
      {qrSuccessMessage && !showScanner && (
        <div
          role="status"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            padding: '14px 18px',
            marginBottom: 20,
            border: '1px solid #bbf7d0',
            borderRadius: 12,
            background: '#f0fdf4',
            color: '#166534',
            fontSize: 14,
            fontWeight: 500,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
            }}
          >
            <CheckCheck size={20} />
            <span>{qrSuccessMessage}</span>
          </div>

          <button
            type="button"
            onClick={() => setQrSuccessMessage('')}
            aria-label="Fermer le message"
            style={{
              border: 'none',
              background: 'transparent',
              color: '#166534',
              cursor: 'pointer',
            }}
          >
            <X size={18} />
          </button>
        </div>
      )}

      {/* NOTIFICATIONS */}
      {showNotifications && (
        <>
          <div
            onClick={() => setShowNotifications(false)}
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 10000,
              background: 'transparent',
            }}
          />

          <div
            style={{
              position: 'fixed',
              top: 105,
              right: 25,
              width: 360,
              maxWidth: 'calc(100vw - 32px)',
              background: '#fff',
              border: '1px solid #e5e7eb',
              borderRadius: 12,
              boxShadow: '0 8px 30px rgba(0,0,0,0.2)',
              zIndex: 10001,
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                padding: 15,
                borderBottom: '1px solid #eee',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <strong>Notifications</strong>

              {unreadCount > 0 && (
                <button
                  onClick={handleMarkAllRead}
                  style={{
                    border: 'none',
                    background: 'transparent',
                    color: '#168653',
                    cursor: 'pointer',
                    fontSize: 12,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 5,
                  }}
                >
                  <CheckCheck size={15} />
                  Tout lire
                </button>
              )}
            </div>

            <div
              style={{
                maxHeight: 350,
                overflowY: 'auto',
              }}
            >
              {notifications.length === 0 ? (
                <p
                  style={{
                    padding: 20,
                    textAlign: 'center',
                    color: '#777',
                    fontSize: 14,
                  }}
                >
                  Aucune notification pour le moment.
                </p>
              ) : (
                notifications.map((notification) => (
                  <div
                    key={notification.id}
                    style={{
                      padding: 14,
                      borderBottom: '1px solid #f0f0f0',
                      background: notification.read
                        ? '#fff'
                        : '#f0faf5',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      gap: 10,
                    }}
                  >
                    <div style={{ flex: 1 }}>
                      <strong style={{ fontSize: 14 }}>
                        {notification.title}
                      </strong>

                      <p
                        style={{
                          margin: '5px 0',
                          fontSize: 13,
                          color: '#555',
                        }}
                      >
                        {notification.body}
                      </p>

                      <small style={{ color: '#999' }}>
                        {notification.createdAt
                          ? new Date(
                              notification.createdAt
                            ).toLocaleString('fr-FR')
                          : ''}
                      </small>
                    </div>

                    {!notification.read && (
                      <button
                        onClick={() =>
                          handleMarkRead(notification.id)
                        }
                        title="Marquer comme lue"
                        style={{
                          border: 'none',
                          background: 'transparent',
                          color: '#168653',
                          cursor: 'pointer',
                          padding: 4,
                        }}
                      >
                        <CheckCheck size={18} />
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </>
      )}

      {/* CONTENU DASHBOARD */}
      {loading ? (
        <div className="card">
          Chargement du tableau de bord...
        </div>
      ) : error ? (
        <div
          className="card"
          style={{ display: 'grid', gap: 12 }}
        >
          <div className="badge badge-red">
            Impossible de joindre le serveur
          </div>

          <button
            className="btn btn-primary"
            onClick={() => load()}
          >
            Réessayer
          </button>
        </div>
      ) : (
        <>
          <div
            className="grid grid-4"
            style={{ marginBottom: 20 }}
          >
            {stats.map(
              ({ label, value, icon: Icon, color }) => (
                <div className="card stat-card" key={label}>
                  <div className={'stat-icon ' + color}>
                    <Icon size={22} />
                  </div>

                  <div>
                    <div className="stat-value">{value}</div>
                    <div className="stat-label">{label}</div>
                  </div>
                </div>
              )
            )}
          </div>

          <div className="card">
            <h3 style={{ marginBottom: 16 }}>
              Commandes des 7 derniers jours
            </h3>

            <div style={{ height: 260 }}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={days}>
                  <defs>
                    <linearGradient
                      id="merchantOrdersGradient"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="0%"
                        stopColor="#1f9d63"
                        stopOpacity={0.4}
                      />
                      <stop
                        offset="100%"
                        stopColor="#1f9d63"
                        stopOpacity={0}
                      />
                    </linearGradient>
                  </defs>

                  <XAxis
                    dataKey="jour"
                    axisLine={false}
                    tickLine={false}
                  />

                  <YAxis
                    allowDecimals={false}
                    axisLine={false}
                    tickLine={false}
                  />

                  <Tooltip />

                  <Area
                    type="monotone"
                    dataKey="commandes"
                    stroke="#1f9d63"
                    strokeWidth={3}
                    fill="url(#merchantOrdersGradient)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </>
      )}
    </>
  );
}
