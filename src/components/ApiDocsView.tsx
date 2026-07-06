/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { ArrowLeft, BookOpen, Send, CheckCircle2, AlertTriangle, Play, HelpCircle } from 'lucide-react';
import { apiFetch } from '../services/apiClient';

interface ApiDocsViewProps {
  onGoBack: () => void;
}

interface Endpoint {
  method: 'GET' | 'POST' | 'PUT';
  path: string;
  description: string;
  category: string;
  requestBody?: string;
  responseExample: string;
}

const ENDPOINTS: Endpoint[] = [
  {
    method: 'GET',
    path: '/api/health',
    description: 'Verificar el estado general del servidor y conexión de base de datos.',
    category: 'General',
    responseExample: JSON.stringify({ status: 'ok', timestamp: '2026-06-25T20:20:44.123Z' }, null, 2)
  },
  {
    method: 'POST',
    path: '/api/v1/auth/login',
    description: 'Autenticación del usuario y devolución del perfil y estado de cuenta.',
    category: 'Autenticación y Turnos',
    requestBody: JSON.stringify({ email: 'admin@granizados.com', password: 'admin' }, null, 2),
    responseExample: JSON.stringify({ success: true, user: { id: 'usr-admin', email: 'admin@granizados.com', nombre: 'Administrador Principal', rol: 'Admin', estado: 'Activo' } }, null, 2)
  },
  {
    method: 'GET',
    path: '/api/v1/turno/activo/usr-juan',
    description: 'Obtener el turno activo de un empleado en base a su ID.',
    category: 'Autenticación y Turnos',
    responseExample: JSON.stringify({ id: 'tur-123', empleado_id: 'usr-juan', empleado_nombre: 'Juan Pérez', fecha_inicio: '2026-06-25T10:00:00Z', estado: 'Abierto' }, null, 2)
  },
  {
    method: 'GET',
    path: '/api/v1/inventory',
    description: 'Obtener la lista completa de insumos, vasos, tapas y pitillos con sus niveles de stock.',
    category: 'Inventario',
    responseExample: JSON.stringify([
      { id: 'inv-mezcla-mango', nombre: 'Mezcla de Mango', tipo: 'insumo', cantidad_actual: 15000, cantidad_minima: 3000, unidad: 'ml' },
      { id: 'inv-vaso-8oz', nombre: 'Vasos 8 oz', tipo: 'vaso', cantidad_actual: 350, cantidad_minima: 100, unidad: 'unidades' }
    ], null, 2)
  },
  {
    method: 'POST',
    path: '/api/v1/inventory/purchase',
    description: 'Registrar la compra de insumos a un proveedor y abastecer automáticamente el stock.',
    category: 'Inventario',
    requestBody: JSON.stringify({
      compra: {
        id: 'comp-123',
        proveedor_id: 'prov-distri',
        proveedor_nombre: 'Distribuidora Central',
        total: 50000,
        fecha: '2026-06-25T13:00:00Z',
        items: [
          { insumo_id: 'inv-vaso-8oz', nombre: 'Vasos 8 oz', cantidad: 100, precio_unitario: 500, subtotal: 50000 }
        ]
      }
    }, null, 2),
    responseExample: JSON.stringify({ success: true, message: 'Compra guardada y stock incrementado.' }, null, 2)
  },
  {
    method: 'POST',
    path: '/api/v1/sync',
    description: 'Sincronizar la cola de operaciones registradas de manera offline (ventas, cierres de turno, mermas).',
    category: 'Sincronización',
    requestBody: JSON.stringify({
      syncQueue: [
        {
          id: 'op-1',
          type: 'venta',
          data: {
            id: 'vta-999',
            turno_id: 'tur-123',
            fecha: '2026-06-25T12:30:00Z',
            total_original: 6000,
            descuento_aplicado: 0,
            total_final: 6000,
            metodo_pago: 'Efectivo',
            tipo_pedido: 'Local',
            estado: 'Completada',
            items: [
              { producto_id: 'sab-mango-tam-12oz', sabor_nombre: 'Mango', tamano_nombre: '12oz', cantidad: 1, precio_unitario: 6000, subtotal: 6000, toppings: [] }
            ]
          }
        }
      ]
    }, null, 2),
    responseExample: JSON.stringify({ success: true, processed: 1, results: [{ id: 'vta-999', success: true }] }, null, 2)
  },
  {
    method: 'GET',
    path: '/api/v1/audits',
    description: 'Obtener el registro histórico detallado de auditoría (logs del sistema).',
    category: 'Reportes y Auditoría',
    responseExample: JSON.stringify([
      { id: 'aud-init', usuario_nombre: 'Administrador Principal', tabla: 'sistema', accion: 'INSERT', datos_nuevos: 'Seeding inicial completo', fecha: '2026-06-25T08:00:00Z' }
    ], null, 2)
  }
];

export default function ApiDocsView({ onGoBack }: ApiDocsViewProps) {
  const [selectedEndpoint, setSelectedEndpoint] = useState<Endpoint>(ENDPOINTS[0]);
  const [payloadInput, setPayloadInput] = useState<string>(ENDPOINTS[0].requestBody || '');
  const [responseCode, setResponseCode] = useState<number | null>(null);
  const [responseBody, setResponseBody] = useState<string>('');
  const [loading, setLoading] = useState(false);

  const handleSelectEndpoint = (ep: Endpoint) => {
    setSelectedEndpoint(ep);
    setPayloadInput(ep.requestBody || '');
    setResponseCode(null);
    setResponseBody('');
  };

  const handleTestApi = async () => {
    setLoading(true);
    setResponseCode(null);
    setResponseBody('');

    try {
      const options: RequestInit = {
        method: selectedEndpoint.method,
        headers: {
          'Content-Type': 'application/json'
        }
      };

      if (selectedEndpoint.method !== 'GET' && payloadInput) {
        options.body = payloadInput;
      }

      const res = await apiFetch(selectedEndpoint.path, options);
      const data = await res.json();
      
      setResponseCode(res.status);
      setResponseBody(JSON.stringify(data, null, 2));
    } catch (err: any) {
      setResponseCode(500);
      setResponseBody(JSON.stringify({ error: 'No se pudo conectar con el dev server.', details: err.message }, null, 2));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto p-4 md:p-8 text-white" id="api_docs_main">
      <div className="flex justify-between items-center bg-slate-900 border border-slate-800 rounded-2xl p-4 mb-8">
        <button
          onClick={onGoBack}
          className="flex items-center gap-2 text-xs font-bold text-slate-400 hover:text-white transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Volver al Dashboard</span>
        </button>
        <span className="bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full flex items-center gap-1">
          <BookOpen className="w-3.5 h-3.5" />
          Especificación de API OpenAPI
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left column: Endpoints list */}
        <div className="lg:col-span-4 space-y-6">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
            <h3 className="text-xs uppercase font-black text-slate-500 tracking-wider mb-3 px-2">Endpoints</h3>
            <div className="space-y-1">
              {ENDPOINTS.map((ep) => {
                const isActive = selectedEndpoint.path === ep.path && selectedEndpoint.method === ep.method;
                return (
                  <button
                    key={`${ep.method}-${ep.path}`}
                    onClick={() => handleSelectEndpoint(ep)}
                    className={`w-full text-left p-3 rounded-xl transition flex flex-col gap-1 cursor-pointer text-xs ${
                      isActive
                        ? 'bg-slate-950 border border-sky-500/20 shadow-md'
                        : 'bg-slate-900 hover:bg-slate-950 border border-transparent'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className={`px-1.5 py-0.5 rounded text-[9px] font-black tracking-wider uppercase font-mono ${
                        ep.method === 'GET'
                          ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                          : ep.method === 'POST'
                          ? 'bg-sky-500/10 text-sky-400 border border-sky-500/20'
                          : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                      }`}>
                        {ep.method}
                      </span>
                      <span className="font-mono text-slate-300 font-bold truncate">{ep.path}</span>
                    </div>
                    <span className="text-slate-500 text-[10px] truncate">{ep.description}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 text-xs text-slate-400 space-y-3">
            <h4 className="font-bold text-slate-200 flex items-center gap-1.5">
              <HelpCircle className="w-4 h-4 text-emerald-400" />
              ¿Cómo funciona?
            </h4>
            <p className="leading-relaxed">
              Esta interfaz es un playground interactivo de API que te permite realizar peticiones REST reales contra el servidor local de desarrollo.
            </p>
            <p className="leading-relaxed">
              Usa los formularios para editar los payloads en formato JSON y ver las respuestas en tiempo real.
            </p>
          </div>
        </div>

        {/* Right column: Playground */}
        <div className="lg:col-span-8 bg-slate-900 border border-slate-800 rounded-2xl p-6">
          <div className="border-b border-slate-800 pb-4 mb-6">
            <span className="bg-slate-950 text-slate-400 border border-slate-800 font-bold text-[10px] px-2.5 py-1 rounded-md uppercase tracking-wider">
              {selectedEndpoint.category}
            </span>
            <div className="flex items-center gap-3 mt-3">
              <span className={`px-2.5 py-1 rounded-md text-xs font-black tracking-widest uppercase font-mono ${
                selectedEndpoint.method === 'GET'
                  ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                  : 'bg-sky-500/10 text-sky-400 border border-sky-500/20'
              }`}>
                {selectedEndpoint.method}
              </span>
              <span className="text-lg font-mono font-black text-slate-100">{selectedEndpoint.path}</span>
            </div>
            <p className="text-xs text-slate-400 mt-2 leading-relaxed">{selectedEndpoint.description}</p>
          </div>

          <div className="space-y-6">
            {/* Request Body Editor */}
            {selectedEndpoint.method !== 'GET' && (
              <div>
                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2">
                  Request Payload (JSON Body)
                </label>
                <textarea
                  value={payloadInput}
                  onChange={(e) => setPayloadInput(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 text-slate-300 font-mono text-xs rounded-xl p-4 h-44 resize-none outline-none focus:border-slate-700 transition"
                />
              </div>
            )}

            {/* Actions */}
            <div className="flex justify-end">
              <button
                onClick={handleTestApi}
                disabled={loading}
                className="bg-sky-500 hover:bg-sky-600 disabled:bg-slate-800 text-white font-bold text-xs py-3 px-6 rounded-xl flex items-center gap-2 transition cursor-pointer"
              >
                <Play className="w-4 h-4" />
                <span>{loading ? 'Enviando...' : 'Probar API (Test endpoint)'}</span>
              </button>
            </div>

            {/* Results */}
            {(responseCode !== null || responseBody) && (
              <div className="space-y-3 border-t border-slate-800 pt-6 animate-fadeIn">
                <div className="flex justify-between items-center">
                  <h4 className="text-[10px] font-black text-slate-500 uppercase tracking-widest">
                    Response Output
                  </h4>
                  {responseCode && (
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                      responseCode >= 200 && responseCode < 300
                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                        : 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                    }`}>
                      Status: {responseCode}
                    </span>
                  )}
                </div>
                <pre className="w-full bg-slate-950 border border-slate-800 rounded-xl p-4 text-xs font-mono text-slate-300 overflow-x-auto max-h-64 whitespace-pre">
                  {responseBody}
                </pre>
              </div>
            )}

            {/* Schema reference */}
            {!responseBody && (
              <div className="bg-slate-950/40 border border-slate-800/60 rounded-xl p-4 space-y-2">
                <h4 className="text-[10px] font-black text-slate-500 uppercase tracking-widest">
                  Response Schema Model (Ejemplo)
                </h4>
                <pre className="text-[11px] font-mono text-slate-500 whitespace-pre overflow-x-auto">
                  {selectedEndpoint.responseExample}
                </pre>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
