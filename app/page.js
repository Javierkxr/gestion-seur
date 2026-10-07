"use client";

import { useEffect, useState } from "react";
import {
  SEUR_SERVICIOS,
  SERVICIO_POR_DEFECTO,
  getServicio,
} from "../lib/seur-servicios";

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

// Formatea ECB de 14 dígitos como "14 451 6 9988752 2" (2-3-1-7-1)
// Ej: "14451699887522" → "14 451 6 9988752 2"
function formatECB(ecb) {
  const raw = (ecb || "").replace(/\s/g, "");
  if (raw.length !== 14) return raw;
  return `${raw.slice(0, 2)} ${raw.slice(2, 5)} ${raw.slice(5, 6)} ${raw.slice(6, 13)} ${raw.slice(13)}`;
}

function fmtDateDDMMYY(d) {
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yy = String(d.getFullYear()).slice(-2);
  return `${dd}/${mm}/${yy}`;
}

function fmtDateDDMMYYYY(d) {
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function fmtDateYYMMDD(d) {
  const yy = String(d.getFullYear()).slice(-2);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yy}${mm}${dd}`;
}

function agregarEtiqueta(doc, order, shipment, JsBarcode) {
  const address = order.shipping_address;
  const customerName = (
    address?.name ||
    [order.customer?.first_name, order.customer?.last_name]
      .filter(Boolean)
      .join(" ")
  ).toUpperCase();

  const ciudad = (address?.city || "").toUpperCase();
  const ciudadCorta = ciudad.slice(0, 8);

  const ecbRaw = (shipment.ecb || shipment.tracking || "").replace(/\s/g, "");
  const ecbFormateado = formatECB(ecbRaw);
  const localizador = shipment.tracking || "";

  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const refExp = `18372-14-${fmtDateYYMMDD(today)}${localizador}-1-SEUR`;

  const W = 105;
  const M = 5;

  // ── Cabecera ──────────────────────────────────────────
  doc.setFontSize(9);
  doc.setFont("helvetica", "bold");
  doc.text(getServicio(shipment.servicio).etiqueta, M, 8);
  doc.text("SEUR", W - M, 8, { align: "right" });

  // ── Ruta ──────────────────────────────────────────────
  doc.setFontSize(8);
  doc.setFont("helvetica", "normal");
  doc.text("de CORDOBA", M, 15);

  doc.setFontSize(26);
  doc.setFont("helvetica", "bold");
  doc.text(ciudadCorta, M, 27);

  // ── Código de barras ──────────────────────────────────
  const canvas = document.createElement("canvas");
  JsBarcode(canvas, ecbRaw, {
    format: "ITF",
    displayValue: false,
    width: 2,
    height: 60,
    margin: 0,
  });
  doc.addImage(canvas.toDataURL("image/png"), "PNG", M, 32, W - 2 * M, 22);

  // ── Número ECB formateado ─────────────────────────────
  doc.setFontSize(9);
  doc.setFont("helvetica", "bold");
  doc.text(ecbFormateado, W / 2, 58, { align: "center" });

  // ── P.PAGADOS + fecha ─────────────────────────────────
  doc.setFontSize(8);
  doc.setFont("helvetica", "normal");
  doc.text(`P.PAGADOS     ${fmtDateDDMMYY(today)}`, M, 65);

  doc.setLineWidth(0.3);
  doc.line(M, 69, W - M, 69);

  // ── Remitente ─────────────────────────────────────────
  doc.setFontSize(7);
  doc.setFont("helvetica", "bold");
  doc.text("REMITE:", M, 74);
  doc.setFont("helvetica", "normal");
  doc.text("PASTELERÍA BUTTERFLY", M, 79);
  doc.text("AVD/ CAÑITO BAZAN 1 LOCAL 10, 1, 10", M, 83);
  doc.text("14011 CORDOBA - ES", M, 87);
  doc.text("CCC: 18372-14", M, 91);

  doc.line(M, 95, W - M, 95);

  // ── Destinatario ──────────────────────────────────────
  doc.setFontSize(8);
  doc.setFont("helvetica", "bold");
  doc.text("DESTINATARIO:", M, 101);
  doc.text(customerName, M, 107);
  doc.setFont("helvetica", "normal");

  const maxW = W - 2 * M;
  const dir = [address?.address1, address?.address2].filter(Boolean).join(", ");
  const dirLines = doc.splitTextToSize(dir || "", maxW);
  doc.setFontSize(7);
  doc.text(dirLines[0], M, 112);
  doc.text(`${address?.zip || ""} ${ciudad} - ES`.trim(), M, 117);

  doc.line(M, 121, W - M, 121);

  // ── Ref. Exp. y Obs ───────────────────────────────────
  doc.setFontSize(6.5);
  doc.text(`Ref. Exp.: ${refExp}`, M, 127);
  doc.text(`Obs: ENTREGA:${fmtDateDDMMYYYY(tomorrow)},Alimentación/lácteos`, M, 133);
}

export default function Home() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [shipments, setShipments] = useState({});
  const [manualTracking, setManualTracking] = useState({});
  const [serviciosSeleccionados, setServiciosSeleccionados] = useState({});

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
    const servicio = serviciosSeleccionados[orderId] || SERVICIO_POR_DEFECTO;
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
      servicio,
    };

    try {
      const res = await fetch("/api/seur/envio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(
          data.error || data.message || "No se ha podido generar el envío"
        );
      }

      if (data.etiqueta_pdf) {
        const byteCharacters = atob(data.etiqueta_pdf);
        const byteNumbers = new Array(byteCharacters.length);
        for (let i = 0; i < byteCharacters.length; i++) {
          byteNumbers[i] = byteCharacters.charCodeAt(i);
        }
        const byteArray = new Uint8Array(byteNumbers);
        const blob = new Blob([byteArray], { type: 'application/pdf' });
        const url = URL.createObjectURL(blob);
        window.open(url, '_blank');
      }

      updateShipment(orderId, {
        tracking: data.tracking,
        shipmentCode: data.shipmentCode,
        ecb: data.ecb,
        servicio,
        loading: false,
      });
    } catch (err) {
      updateShipment(orderId, { error: err.message, loading: false });
    }
  }

  async function handleGenerarPDF(order) {
    const shipment = shipments[order.id];
    if (!shipment?.tracking) return;

    const { jsPDF } = await import("jspdf");
    const { default: JsBarcode } = await import("jsbarcode");

    const doc = new jsPDF({ unit: "mm", format: "a6", orientation: "portrait" });
    agregarEtiqueta(doc, order, shipment, JsBarcode);

    window.open(URL.createObjectURL(doc.output("blob")), "_blank");
  }

  async function handleGenerarTodosPDFs() {
    const ordersConTracking = orders.filter((o) => shipments[o.id]?.tracking);
    if (ordersConTracking.length === 0) return;

    const { jsPDF } = await import("jspdf");
    const { default: JsBarcode } = await import("jsbarcode");

    const doc = new jsPDF({ unit: "mm", format: "a6", orientation: "portrait" });
    ordersConTracking.forEach((order, index) => {
      if (index > 0) doc.addPage();
      agregarEtiqueta(doc, order, shipments[order.id], JsBarcode);
    });

    window.open(URL.createObjectURL(doc.output("blob")), "_blank");
  }

  async function handleGenerarManifiesto() {
    const conTracking = orders.filter((o) => shipments[o.id]?.tracking);
    if (conTracking.length === 0) return;

    const { jsPDF } = await import("jspdf");

    const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const M = 8;
    const W = 210;
    const pageW = W - 2 * M; // 194mm

    const totalExp = conTracking.length;
    const totalBultos = totalExp;
    const totalKg = conTracking.reduce(
      (sum, o) => sum + (o.total_weight || 500) / 1000,
      0
    );
    const hora = `${String(today.getHours()).padStart(2, "0")}:${String(today.getMinutes()).padStart(2, "0")}`;

    const hline = (y, w = 0.3) => {
      doc.setLineWidth(w);
      doc.line(M, y, W - M, y);
    };

    // ── CABECERA (3 columnas) ─────────────────────────────────
    let y = 10;

    // Izquierda
    doc.setFontSize(8);
    doc.setFont("helvetica", "bold");
    doc.text("Pastelería Butterfly", M, y);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.text("AVD/ CAÑITO BAZAN 1", M, y + 4.5);
    doc.text("CORDOBA", M, y + 9);
    doc.text("14011", M, y + 13.5);

    // Centro
    doc.setFontSize(13);
    doc.setFont("helvetica", "bold");
    doc.text("MANIFIESTO DE CARGA", W / 2, y + 5, { align: "center" });
    doc.setFontSize(8);
    doc.setFont("helvetica", "normal");
    doc.text("DELEGACION (014) CORDOBA", W / 2, y + 11, { align: "center" });

    // Derecha
    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    doc.text("SEUR", W - M, y, { align: "right" });
    doc.setFontSize(7.5);
    doc.setFont("helvetica", "normal");
    doc.text(`FECHA: ${fmtDateDDMMYYYY(today)}`, W - M, y + 5, { align: "right" });
    doc.text(`HORA: ${hora}`, W - M, y + 10, { align: "right" });
    doc.text("PAGINA: 1/1", W - M, y + 15, { align: "right" });
    doc.text("REMITENTE 1/1", W - M, y + 20, { align: "right" });

    y += 27;
    hline(y, 0.5);
    y += 4;

    // ── LÍNEA DE CLIENTE ─────────────────────────────────────
    doc.setFontSize(7.5);
    doc.setFont("helvetica", "normal");
    doc.text(
      "CCC: 18372   CLIENTE: Pastelería Butterfly   DIRECCIÓN: AVD/ CAÑITO BAZAN 1 LOCAL 10, 1, 10",
      M, y
    );
    y += 4.5;
    doc.text(
      `CORDOBA  14011  CIF/NIF: 30962625W   TOTAL EXP: ${totalExp}   TOTAL BULTOS: ${totalBultos}   TOTAL KG: ${totalKg.toFixed(2)}`,
      M, y
    );
    y += 4.5;
    doc.text("TOTAL REEMBOLSO: 0   TOTAL SEGURO: 0   TOTAL VALOR RS: 0 EUR", M, y);
    y += 4;
    hline(y, 0.5);
    y += 3;

    // ── CABECERA DE TABLA ─────────────────────────────────────
    // Anchos: 42+54+10+10+10+10+14+10+16+18 = 194
    const cols = [
      { label: "REFERENCIA",    w: 42 },
      { label: "CONSIGNATARIO", w: 54 },
      { label: "DES",           w: 10 },
      { label: "PRO",           w: 10 },
      { label: "SER",           w: 10 },
      { label: "BUL",           w: 10 },
      { label: "KGS",           w: 14 },
      { label: "POR",           w: 10 },
      { label: "REEMBOLSO",     w: 16 },
      { label: "SEGURO",        w: 18 },
    ];
    const colX = [];
    let cx = M;
    cols.forEach((c) => { colX.push(cx); cx += c.w; });

    const hdrH = 6;
    doc.setFillColor(190, 190, 190);
    doc.rect(M, y, pageW, hdrH, "F");
    doc.setLineWidth(0.2);
    doc.rect(M, y, pageW, hdrH, "S");
    doc.setFontSize(6.5);
    doc.setFont("helvetica", "bold");
    cols.forEach((col, i) => {
      if (i > 0) doc.line(colX[i], y, colX[i], y + hdrH);
      doc.text(col.label, colX[i] + 1, y + 4);
    });
    y += hdrH;

    // Sub-columnas dentro de las filas ECB (posiciones absolutas)
    const ecbX  = [M,    M+35, M+62, M+115, M+134, M+148, M+161, M+172, M+183];
    const ecbLbl = ["ECB","REF. BULTO","OBSERVACIONES","VALOR RS","PESO","ALTO","ANCHO","LARGO","VOLUMEN"];

    // ── FILAS DE PEDIDOS ─────────────────────────────────────
    conTracking.forEach((order) => {
      const shipment = shipments[order.id];
      const address  = order.shipping_address;
      const nombre   = (
        address?.name ||
        [order.customer?.first_name, order.customer?.last_name].filter(Boolean).join(" ")
      ).toUpperCase();
      const ciudad   = (address?.city || "").toUpperCase();
      const cp       = address?.zip || "";
      const telefono = address?.phone || "";
      const des      = cp.slice(0, 3);
      const ref      = `18372-14-${fmtDateYYMMDD(today)}${shipment.tracking}-1-SEUR`;
      const kg       = ((order.total_weight || 500) / 1000).toFixed(2);
      const ecbVal   = String(shipment.ecb || shipment.tracking || "");
      const obs      = `ENTREGA:${fmtDateDDMMYYYY(tomorrow)},Alimentación/lácteos`;
      const servicio = getServicio(shipment.servicio);

      const mainH   = 23;
      const ecbHH   = 4.5;
      const ecbDH   = 4.5;
      const obsH    = 4.5;

      if (y + mainH + ecbHH + ecbDH + obsH > 262) {
        doc.addPage();
        y = 15;
      }

      // Fila principal
      doc.setLineWidth(0.2);
      doc.rect(M, y, pageW, mainH, "S");
      cols.forEach((_, i) => {
        if (i > 0) doc.line(colX[i], y, colX[i], y + mainH);
      });

      doc.setFontSize(6.5);
      doc.setFont("helvetica", "normal");

      // Referencia (col 0) — puede partir en 2 líneas
      doc.text(doc.splitTextToSize(ref, cols[0].w - 2).slice(0, 2), colX[0] + 1, y + 4);

      // Consignatario (col 1) — multilínea
      const dir = [address?.address1, address?.address2].filter(Boolean).join(", ");
      doc.text(doc.splitTextToSize(nombre, cols[1].w - 2)[0], colX[1] + 1, y + 4);
      doc.text(doc.splitTextToSize(dir, cols[1].w - 2)[0],    colX[1] + 1, y + 8.5);
      doc.text(`${cp} ${ciudad}`,   colX[1] + 1, y + 13);
      doc.text("PAIS DESTINO:ES",   colX[1] + 1, y + 17.5);
      if (telefono) doc.text(`TLF: ${telefono}`, colX[1] + 1, y + 22);

      // Columnas numéricas
      doc.text(des,  colX[2] + 1, y + 4);
      doc.text(String(servicio.productCode), colX[3] + 1, y + 4);
      doc.text(String(servicio.serviceCode), colX[4] + 1, y + 4);
      doc.text("1",  colX[5] + 1, y + 4);
      doc.text(kg,   colX[6] + 1, y + 4);
      doc.text("P",  colX[7] + 1, y + 4);

      y += mainH;

      // Cabecera sub-fila ECB
      doc.setFillColor(228, 228, 228);
      doc.rect(M, y, pageW, ecbHH, "F");
      doc.setLineWidth(0.2);
      doc.rect(M, y, pageW, ecbHH, "S");
      doc.setFontSize(5.5);
      doc.setFont("helvetica", "bold");
      ecbLbl.forEach((lbl, i) => doc.text(lbl, ecbX[i] + 1, y + 3));
      y += ecbHH;

      // Datos ECB
      doc.setLineWidth(0.2);
      doc.rect(M, y, pageW, ecbDH, "S");
      doc.setFontSize(6.5);
      doc.setFont("helvetica", "normal");
      doc.text(ecbVal, ecbX[0] + 1, y + 3);
      doc.text("1.00", ecbX[4] + 1, y + 3); // columna PESO
      y += ecbDH;

      // OBS
      doc.setLineWidth(0.2);
      doc.rect(M, y, pageW, obsH, "S");
      doc.text(obs, M + 1, y + 3);
      y += obsH;
    });

    // ── PIE ──────────────────────────────────────────────────
    if (y > 222) { doc.addPage(); y = 15; }

    y += 5;
    hline(y, 0.5);
    y += 6;

    const footY = y;

    // Izquierda: título + áreas de firma
    doc.setFontSize(8);
    doc.setFont("helvetica", "bold");
    doc.text(`MANIFIESTO DE CARGA ${fmtDateDDMMYYYY(today)}`, M, footY);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.text("CLIENTE", M + 14, footY + 14);
    doc.text("CONFORME CONDUCTOR", M + 68, footY + 14);
    doc.line(M,      footY + 24, M + 55,  footY + 24);
    doc.line(M + 62, footY + 24, M + 120, footY + 24);

    // Derecha: totales
    const rX = W - M - 58;
    doc.setFontSize(8);
    doc.setFont("helvetica", "bold");
    doc.text("TOTAL GENERAL", rX, footY);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.text(`TOTAL EXPEDICIONES: ${totalExp}`,   rX, footY + 6);
    doc.text(`TOTAL BULTOS: ${totalBultos}`,       rX, footY + 12);
    doc.text(`TOTAL KGS: ${totalKg.toFixed(2)}`,  rX, footY + 18);
    doc.text("TOTAL REEMBOLSO: 0",                rX, footY + 24);
    doc.text("TOTAL SEGURO: 0",                   rX, footY + 30);
    doc.text("TOTAL VALOR RS:",                   rX, footY + 36);

    // Aviso legal
    y = footY + 42;
    hline(y, 0.3);
    y += 4;
    doc.setFontSize(5.5);
    doc.setFont("helvetica", "normal");
    const disclaimer =
      "SEUR NO RECONOCE EL VALOR Y CONTENIDO DE LA MERCANCÍA TRANSPORTADA NI LOS DATOS " +
      "DECLARADOS QUE FIGUREN EN ESTE DOCUMENTO. LAS CONDICIONES DE TRANSPORTE SON LAS " +
      "INDICADAS EN EL CONTRATO CLIENTE O EN EL REVERSO DE LA ETIQUETA.";
    doc.text(doc.splitTextToSize(disclaimer, pageW), M, y);

    window.open(URL.createObjectURL(doc.output("blob")), "_blank");
  }

  function toggleManualTracking(orderId) {
    setManualTracking((prev) => ({
      ...prev,
      [orderId]: {
        open: !prev[orderId]?.open,
        value: prev[orderId]?.value || "",
      },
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
        throw new Error(
          data.error || data.message || "No se ha podido registrar el tracking"
        );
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
        throw new Error(
          data.error || data.message || "No se ha podido registrar el tracking"
        );
      }

      updateShipment(orderId, { sending: false, sent: true });
    } catch (err) {
      updateShipment(orderId, { error: err.message, sending: false });
    }
  }

  async function handleMarcarEnviado(order) {
    const orderId = order.id;
    if (
      !window.confirm(
        `¿Marcar el pedido #${order.order_number} como enviado en Shopify sin número de seguimiento? Desaparecerá del panel.`
      )
    ) {
      return;
    }

    updateShipment(orderId, { marking: true, error: null });

    try {
      const res = await fetch("/api/shopify/fulfillment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order_id: orderId }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(
          data.error || data.message || "No se ha podido marcar como enviado"
        );
      }

      setOrders((prev) => prev.filter((o) => o.id !== orderId));
    } catch (err) {
      updateShipment(orderId, { error: err.message, marking: false });
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/login";
  }

  const ordersConTracking = orders.filter((o) => shipments[o.id]?.tracking);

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

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            {ordersConTracking.length > 0 && (
              <>
                <button
                  onClick={handleGenerarManifiesto}
                  className="rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-amber-700"
                >
                  Generar manifiesto
                </button>
                <button
                  onClick={handleGenerarTodosPDFs}
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700"
                >
                  Generar todos los PDFs ({ordersConTracking.length})
                </button>
              </>
            )}
            <div className="flex items-center gap-2 rounded-full bg-white px-4 py-2 shadow-sm">
              <span className="text-sm text-gray-500">Pendientes</span>
              <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-blue-600 px-2 text-sm font-semibold text-white">
                {orders.length}
              </span>
            </div>
            <button
              onClick={handleLogout}
              className="rounded-lg bg-white px-4 py-2 text-sm font-semibold text-gray-700 shadow-sm transition-colors hover:bg-gray-200"
            >
              Salir
            </button>
          </div>
        </header>

        {loading && (
          <p className="rounded-2xl bg-white p-6 text-center text-gray-500 shadow-sm">
            Cargando pedidos...
          </p>
        )}

        {error && (
          <p className="rounded-2xl bg-red-50 p-6 text-red-600 shadow-sm">
            {error}
          </p>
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
                        <span className="font-medium text-gray-900">
                          Cliente:{" "}
                        </span>
                        {customerName || "—"}
                      </p>

                      <p className="text-sm text-gray-600">
                        <span className="font-medium text-gray-900">
                          Dirección:{" "}
                        </span>
                        {formatAddress(address)}
                      </p>

                      <div className="text-sm text-gray-600">
                        <span className="font-medium text-gray-900">
                          Productos:
                        </span>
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
                        <span className="text-base font-semibold">
                          {formatPrice(order)}
                        </span>
                      </p>
                    </div>

                    <div className="flex w-full flex-col gap-2 lg:w-60 lg:shrink-0">
                      <select
                        value={serviciosSeleccionados[order.id] || SERVICIO_POR_DEFECTO}
                        onChange={(e) =>
                          setServiciosSeleccionados((prev) => ({
                            ...prev,
                            [order.id]: e.target.value,
                          }))
                        }
                        disabled={shipment.loading}
                        className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none disabled:opacity-60"
                      >
                        {Object.entries(SEUR_SERVICIOS).map(([clave, s]) => (
                          <option key={clave} value={clave}>
                            {s.nombre}
                          </option>
                        ))}
                      </select>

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

                      {!shipment.tracking && (
                        <button
                          onClick={() => handleMarcarEnviado(order)}
                          disabled={shipment.marking || shipment.loading}
                          className="w-full rounded-lg bg-gray-100 px-4 py-2.5 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-200 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {shipment.marking ? "Marcando..." : "Marcar como enviado"}
                        </button>
                      )}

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
                            <span className="font-semibold">
                              {shipment.tracking}
                            </span>
                          </p>

                          <button
                            onClick={() => handleGenerarPDF(order)}
                            className="w-full rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-700"
                          >
                            Generar PDF pedido
                          </button>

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
