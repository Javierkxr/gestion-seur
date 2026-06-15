"use client";

import { useEffect, useState } from "react";

function base64ToBlob(base64, type = "application/pdf") {
  const byteCharacters = atob(base64);
  const byteNumbers = new Array(byteCharacters.length);
  for (let i = 0; i < byteCharacters.length; i++) {
    byteNumbers[i] = byteCharacters.charCodeAt(i);
  }
  const byteArray = new Uint8Array(byteNumbers);
  return new Blob([byteArray], { type });
}

function formatPrice(order) {
  const amount = Number(order.total_price);
  if (Number.isNaN(amount)) return order.total_price;
  return new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency: order.currency || "EUR",
  }).format(amount);
}

function formatAddress(address) {
  if (!address) return "—";
  return [
    [address.address1, address.address2].filter(Boolean).join(", "),
    [address.zip, address.city].filter(Boolean).join(" "),
    [address.province, address.country].filter(Boolean).join(", "),
  ]
    .filter(Boolean)
    .join(" · ");
}

export default function Home() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [shipments, setShipments] = useState({});
  const [manualTracking, setManualTracking] = useState({});

  useEffect(() => {
    async function fetchOrders() {
      try {
        const res = await fetch("/api/shopify/orders");
        if (!res.ok) {
          throw new Error("No se han podido cargar los pedidos");
        }
        const data = await res.json();
        setOrders(data);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }

    fetchOrders();
  }, []);

  function updateShipment(orderId, patch) {
    setShipments((prev) => ({
      ...prev,
      [orderId]: { ...prev[orderId], ...patch },
    }));
  }

  async function handleGenerateLabel(order) {
    const orderId = order.id;
    updateShipment(orderId, { loading: true, error: null, tracking: null });

    const address = order.shipping_address;
    const nombre = [order.customer?.first_name, order.customer?.last_name]
      .filter(Boolean)
      .join(" ");

    const payload = {
      order_id: orderId,
      nombre,
      direccion: address?.address1,
      ciudad: address?.city,
      codigo_postal: address?.zip,
      telefono: address?.phone,
      peso: order.total_weight || 500,
    };

    try {
      const res = await fetch("/api/seur/envio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || data.message || "No se ha podido generar el envío");
      }

      if (data.etiqueta_pdf) {
        const blob = base64ToBlob(data.etiqueta_pdf);
        const url = URL.createObjectURL(blob);
        window.open(url, "_blank");
      }

      updateShipment(orderId, { tracking: data.tracking, loading: false });
    } catch (err) {
      updateShipment(orderId, { error: err.message, loading: false });
    }
  }

  function toggleManualTracking(orderId) {
    setManualTracking((prev) => ({
      ...prev,
      [orderId]: { open: !prev[orderId]?.open, value: prev[orderId]?.value || "" },
    }));
  }

  function handleManualTrackingChange(orderId, value) {
    setManualTracking((prev) => ({
      ...prev,
      [orderId]: { ...prev[orderId], value },
    }));
  }

  async function handleConfirmManualTracking(order) {
    const orderId = order.id;
    const trackingNumber = manualTracking[orderId]?.value?.trim();

    if (!trackingNumber) return;

    updateShipment(orderId, { loading: true, error: null, tracking: null });

    try {
      const res = await fetch("/api/shopify/fulfillment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order_id: orderId, tracking_number: trackingNumber }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || data.message || "No se ha podido registrar el tracking");
      }

      updateShipment(orderId, { tracking: trackingNumber, loading: false });
      setManualTracking((prev) => ({
        ...prev,
        [orderId]: { open: false, value: "" },
      }));
    } catch (err) {
      updateShipment(orderId, { error: err.message, loading: false });
    }
  }

  async function handleSendTrackingToTikTok(order) {
    const orderId = order.id;
    const trackingNumber = shipments[orderId]?.tracking;

    if (!trackingNumber) return;

    updateShipment(orderId, { sending: true, error: null });

    try {
      const res = await fetch("/api/shopify/fulfillment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order_id: orderId, tracking_number: trackingNumber }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || data.message || "No se ha podido registrar el tracking");
      }

      updateShipment(orderId, { sending: false, sent: true });
    } catch (err) {
      updateShipment(orderId, { error: err.message, sending: false });
    }
  }

  return (
    <div className="min-h-screen flex-1 bg-gray-100 font-sans">
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600 text-lg font-bold text-white shadow-sm">
              S
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-gray-900 sm:text-2xl">
                Gestión Envíos SEUR
              </h1>
              <p className="text-sm text-gray-500">Panel de pedidos pendientes</p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start rounded-full bg-white px-4 py-2 shadow-sm sm:self-auto">
            <span className="text-sm text-gray-500">Pendientes</span>
            <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-blue-600 px-2 text-sm font-semibold text-white">
              {orders.length}
            </span>
          </div>
        </header>

        {loading && (
          <p className="rounded-2xl bg-white p-6 text-center text-gray-500 shadow-sm">
            Cargando pedidos...
          </p>
        )}

        {error && (
          <p className="rounded-2xl bg-red-50 p-6 text-red-600 shadow-sm">{error}</p>
        )}

        {!loading && !error && orders.length === 0 && (
          <p className="rounded-2xl bg-white p-6 text-center text-gray-500 shadow-sm">
            No hay pedidos pendientes.
          </p>
        )}

        {!loading && !error && orders.length > 0 && (
          <ul className="space-y-4 sm:space-y-5">
            {orders.map((order) => {
              const address = order.shipping_address;
              const customerName =
                address?.name ??
                [order.customer?.first_name, order.customer?.last_name]
                  .filter(Boolean)
                  .join(" ");
              const shipment = shipments[order.id] || {};

              return (
                <li
                  key={order.id}
                  className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-gray-900/5 sm:p-6"
                >
                  <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
                    <div className="flex-1 space-y-3">
                      <div className="flex flex-wrap items-center gap-3">
                        <p className="text-2xl font-bold text-gray-900">
                          Pedido #{order.order_number}
                        </p>
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-100 px-3 py-1 text-xs font-semibold text-orange-700">
                          <span className="h-1.5 w-1.5 rounded-full bg-orange-500" />
                          Pendiente de envío
                        </span>
                      </div>

                      <p className="text-sm text-gray-600">
                        <span className="font-medium text-gray-900">Cliente: </span>
                        {customerName || "—"}
                      </p>

                      <p className="text-sm text-gray-600">
                        <span className="font-medium text-gray-900">Dirección: </span>
                        {formatAddress(address)}
                      </p>

                      <div className="text-sm text-gray-600">
                        <span className="font-medium text-gray-900">Productos:</span>
                        <ul className="mt-1 ml-4 list-disc space-y-0.5">
                          {order.line_items?.map((item) => (
                            <li key={item.id}>
                              {item.title} x{item.quantity}
                            </li>
                          ))}
                        </ul>
                      </div>

                      <p className="text-sm text-gray-900">
                        <span className="font-medium">Total del pedido: </span>
                        <span className="text-base font-semibold">{formatPrice(order)}</span>
                      </p>
                    </div>

                    <div className="flex w-full flex-col gap-2 lg:w-60 lg:shrink-0">
                      <button
                        onClick={() => handleGenerateLabel(order)}
                        disabled={shipment.loading}
                        className="w-full rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {shipment.loading
                          ? "Generando envío..."
                          : "Generar etiqueta SEUR"}
                      </button>

                      <button
                        onClick={() => toggleManualTracking(order.id)}
                        className="w-full rounded-lg bg-gray-100 px-4 py-2.5 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-200"
                      >
                        Tracking manual
                      </button>

                      {manualTracking[order.id]?.open && (
                        <div className="flex flex-col gap-2 sm:flex-row">
                          <input
                            type="text"
                            value={manualTracking[order.id]?.value || ""}
                            onChange={(e) =>
                              handleManualTrackingChange(order.id, e.target.value)
                            }
                            placeholder="Número de seguimiento"
                            className="w-full flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                          />
                          <button
                            onClick={() => handleConfirmManualTracking(order)}
                            disabled={shipment.loading}
                            className="shrink-0 rounded-lg bg-gray-800 px-3 py-2 text-sm font-semibold text-white transition-colors hover:bg-gray-900 disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            Confirmar
                          </button>
                        </div>
                      )}

                      {shipment.tracking && (
                        <div className="space-y-2">
                          <p className="text-sm text-green-600">
                            Tracking:{" "}
                            <span className="font-semibold">{shipment.tracking}</span>
                          </p>

                          <button
                            onClick={() => handleSendTrackingToTikTok(order)}
                            disabled={shipment.sending}
                            className="w-full rounded-lg bg-pink-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-pink-700 disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            {shipment.sending
                              ? "Enviando..."
                              : shipment.sent
                              ? "Tracking enviado"
                              : "Enviar tracking a TikTok"}
                          </button>
                        </div>
                      )}

                      {shipment.error && (
                        <p className="text-sm text-red-600">{shipment.error}</p>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
