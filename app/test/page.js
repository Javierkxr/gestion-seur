"use client";

import { useState } from "react";

const TEST_PAYLOAD = {
  nombre: "Juan García Prueba",
  direccion: "Calle Mayor 1",
  ciudad: "Madrid",
  codigo_postal: "28001",
  telefono: "600000000",
  peso: 500,
};

export default function TestPage() {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  async function handleTestEnvio() {
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const res = await fetch("/api/seur/envio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...TEST_PAYLOAD,
          order_id: "TEST" + Date.now(),
        }),
      });

      const data = await res.json();
      setResult({ status: res.status, data });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex-1 bg-zinc-50 px-4 py-10 sm:px-8">
      <div className="mx-auto max-w-3xl space-y-6">
        <h1 className="text-2xl font-semibold text-zinc-900">
          Prueba de envío SEUR
        </h1>

        <button
          onClick={handleTestEnvio}
          disabled={loading}
          className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? "Probando..." : "Probar envío SEUR"}
        </button>

        {error && (
          <p className="rounded-md bg-red-50 p-4 text-red-600">{error}</p>
        )}

        {result && (
          <div className="space-y-2">
            <p className="text-sm text-zinc-600">
              <span className="font-medium text-zinc-700">
                Status HTTP:
              </span>{" "}
              {result.status}
            </p>
            <pre className="overflow-auto rounded-md border border-zinc-200 bg-white p-4 text-xs text-zinc-800">
              {JSON.stringify(result.data, null, 2)}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
}
