/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { db } from '../db';
import { Empleado, User } from '../types';
import { addToSyncQueue, runSynchronization } from '../services/syncService';
import { ArrowLeft, UserPlus, Search, Edit2, Check, X, Phone, DollarSign, ShieldAlert, Save, Trash2 } from 'lucide-react';

interface EmployeesAdminProps {
  onGoBack: () => void;
}

export default function EmployeesAdmin({ onGoBack }: EmployeesAdminProps) {
  const [employees, setEmployees] = useState<Empleado[]>([]);
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<Empleado | null>(null);
  
  // Form states
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [nombre, setNombre] = useState('');
  const [apellido, setApellido] = useState('');
  const [telefono, setTelefono] = useState('');
  const [salario, setSalario] = useState<number | ''>('');
  const [estado, setEstado] = useState<'Activo' | 'Inactivo'>('Activo');
  const [crearUsuario, setCrearUsuario] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('123456');
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    loadEmployees();
  }, []);

  const loadEmployees = async () => {
    const list = await db.empleados.toArray();
    setEmployees(list);
  };

  const handleOpenAdd = () => {
    setSelectedId(null);
    setNombre('');
    setApellido('');
    setTelefono('');
    setSalario('');
    setEstado('Activo');
    setCrearUsuario(false);
    setEmail('');
    setPassword('123456');
    setValidationError(null);
    setShowModal(true);
  };

  const handleOpenEdit = (emp: Empleado) => {
    setSelectedId(emp.id);
    setNombre(emp.nombre);
    setApellido(emp.apellido);
    setTelefono(emp.telefono);
    setSalario(emp.salario);
    setEstado(emp.estado);
    setCrearUsuario(false);
    setEmail('');
    setPassword('123456');
    setValidationError(null);
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!nombre.trim() || !apellido.trim() || !telefono.trim()) {
      setValidationError('Por favor complete todos los campos requeridos (Nombre, Apellido, Teléfono).');
      return;
    }

    if (salario === '' || Number(salario) <= 0) {
      setValidationError('Por favor ingrese un salario mensual válido mayor a cero.');
      return;
    }

    if (crearUsuario) {
      if (!email.trim() || !email.includes('@')) {
        setValidationError('Por favor proporcione un correo electrónico válido para la cuenta de acceso.');
        return;
      }
      if (!password || password.length < 4) {
        setValidationError('La contraseña de acceso debe tener mínimo 4 caracteres.');
        return;
      }
    }

    setValidationError(null);

    const adminUser = await db.users.where('rol').equals('Admin').first();

    if (selectedId) {
      // Edit
      const existing = await db.empleados.get(selectedId);
      if (existing) {
        const updated: Empleado = {
          ...existing,
          nombre,
          apellido,
          telefono,
          salario: Number(salario) || 0,
          estado
        };
        await db.empleados.put(updated);
        addToSyncQueue('empleado', updated);

        // Update corresponding linked User state if exists
        if (existing.user_id) {
          const linkedUser = await db.users.get(existing.user_id);
          if (linkedUser) {
            linkedUser.nombre = `${nombre} ${apellido}`;
            linkedUser.estado = estado;
            await db.users.put(linkedUser);
          }
        }

        // Add Audit log
        await db.auditoria.add({
          id: `aud-${Date.now()}`,
          usuario_id: adminUser?.id || 'admin',
          usuario_nombre: adminUser?.nombre || 'Administrador',
          tabla: 'empleados',
          accion: 'UPDATE',
          datos_anteriores: JSON.stringify(existing),
          datos_nuevos: JSON.stringify(updated),
          fecha: new Date().toISOString()
        });
      }
    } else {
      // Add
      const newId = `emp-${Date.now()}`;
      let userId: string | undefined = undefined;

      if (crearUsuario && email) {
        const uId = `usr-${Date.now()}`;
        const newUser: User = {
          id: uId,
          email: email.trim().toLowerCase(),
          nombre: `${nombre} ${apellido}`,
          rol: 'Empleado',
          estado: estado,
          created_at: new Date().toISOString()
        };
        // Put password into IndexedDB (normally we'd hash, but since we are mirroring auth we put plaintext in password_hash field)
        (newUser as any).password_hash = password;
        await db.users.put(newUser);
        userId = uId;
      }

      const newEmp: Empleado = {
        id: newId,
        user_id: userId,
        nombre,
        apellido,
        telefono,
        salario: Number(salario) || 0,
        estado,
        created_at: new Date().toISOString()
      };

      await db.empleados.put(newEmp);
      addToSyncQueue('empleado', newEmp);

      // Add Audit log
      await db.auditoria.add({
        id: `aud-${Date.now()}`,
        usuario_id: adminUser?.id || 'admin',
        usuario_nombre: adminUser?.nombre || 'Administrador',
        tabla: 'empleados',
        accion: 'INSERT',
        datos_nuevos: JSON.stringify(newEmp),
        fecha: new Date().toISOString()
      });
    }

    setShowModal(false);
    loadEmployees();
    runSynchronization();
  };

  const handleToggleStatus = async (emp: Empleado) => {
    const adminUser = await db.users.where('rol').equals('Admin').first();
    const prev = { ...emp };
    const nextStatus = emp.estado === 'Activo' ? 'Inactivo' : 'Activo';
    
    emp.estado = nextStatus;
    await db.empleados.put(emp);
    addToSyncQueue('empleado', emp);

    if (emp.user_id) {
      const linkedUser = await db.users.get(emp.user_id);
      if (linkedUser) {
        linkedUser.estado = nextStatus;
        await db.users.put(linkedUser);
      }
    }

    await db.auditoria.add({
      id: `aud-${Date.now()}`,
      usuario_id: adminUser?.id || 'admin',
      usuario_nombre: adminUser?.nombre || 'Administrador',
      tabla: 'empleados',
      accion: 'UPDATE',
      datos_anteriores: JSON.stringify(prev),
      datos_nuevos: JSON.stringify(emp),
      fecha: new Date().toISOString()
    });

    loadEmployees();
    runSynchronization();
  };

  const handleDeleteEmployee = (emp: Empleado) => {
    setDeleteConfirm(emp);
  };

  const executeDeleteEmployee = async () => {
    if (!deleteConfirm) return;
    const emp = deleteConfirm;
    setDeleteConfirm(null);

    const adminUser = await db.users.where('rol').equals('Admin').first();

    if (emp.user_id) {
      await db.users.delete(emp.user_id);
    }

    await db.empleados.delete(emp.id);
    addToSyncQueue('empleado_eliminar', { id: emp.id, user_id: emp.user_id });

    await db.auditoria.add({
      id: `aud-${Date.now()}`,
      usuario_id: adminUser?.id || 'admin',
      usuario_nombre: adminUser?.nombre || 'Administrador',
      tabla: 'empleados',
      accion: 'DELETE',
      datos_anteriores: JSON.stringify(emp),
      fecha: new Date().toISOString()
    });

    loadEmployees();
    runSynchronization();
  };

  const filtered = employees.filter(emp => {
    const query = search.toLowerCase();
    return (
      emp.nombre.toLowerCase().includes(query) ||
      emp.apellido.toLowerCase().includes(query) ||
      emp.telefono.includes(query)
    );
  });

  return (
    <div className="max-w-5xl mx-auto p-4 md:p-8 text-white" id="employees_main">
      <div className="flex justify-between items-center bg-slate-900 border border-slate-800 rounded-2xl p-4 mb-8">
        <button
          onClick={onGoBack}
          className="flex items-center gap-2 text-xs font-bold text-slate-400 hover:text-white transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Volver al Dashboard</span>
        </button>
        <button
          onClick={handleOpenAdd}
          className="bg-sky-500 hover:bg-sky-600 text-white font-bold text-xs py-2.5 px-4 rounded-xl flex items-center gap-2 transition cursor-pointer"
        >
          <UserPlus className="w-4 h-4" />
          <span>Agregar Empleado</span>
        </button>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
        <div className="flex justify-between items-center mb-6 flex-wrap gap-4">
          <div>
            <h3 className="text-base font-bold text-white">Directorio de Empleados</h3>
            <p className="text-xs text-slate-400 mt-1">Administra el personal, salarios y credenciales de acceso.</p>
          </div>
          <div className="relative w-64">
            <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar por nombre, apellido..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2 pl-10 pr-4 text-xs text-white placeholder-slate-500 outline-none focus:border-slate-700 transition"
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="text-center py-12 text-slate-500 text-xs">
            No se encontraron empleados registrados.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-500 uppercase font-black tracking-wider">
                  <th className="pb-3">Nombre Completo</th>
                  <th className="pb-3">Contacto</th>
                  <th className="pb-3 text-right">Salario Mensual</th>
                  <th className="pb-3 text-center">Estado</th>
                  <th className="pb-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-850">
                {filtered.map((emp) => (
                  <tr key={emp.id} className="text-slate-300 hover:bg-slate-950/40 transition">
                    <td className="py-4 font-bold text-slate-100 flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center text-xs font-bold uppercase text-sky-400 border border-slate-700">
                        {emp.nombre[0]}{emp.apellido[0]}
                      </div>
                      <div>
                        <div>{emp.nombre} {emp.apellido}</div>
                        <div className="text-[10px] text-slate-500 font-normal">
                          {emp.user_id ? 'Tiene cuenta de acceso' : 'Sin cuenta vinculada'}
                        </div>
                      </div>
                    </td>
                    <td className="py-4">
                      <div className="flex items-center gap-1.5 text-slate-400">
                        <Phone className="w-3.5 h-3.5 text-slate-500" />
                        <span>{emp.telefono}</span>
                      </div>
                    </td>
                    <td className="py-4 text-right font-mono font-bold text-slate-200">
                      ${emp.salario.toLocaleString()}
                    </td>
                    <td className="py-4 text-center">
                      <button
                        onClick={() => handleToggleStatus(emp)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold border transition ${
                          emp.estado === 'Activo'
                            ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20 hover:bg-emerald-500/20'
                            : 'bg-rose-500/10 text-rose-400 border-rose-500/20 hover:bg-rose-500/20'
                        }`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${emp.estado === 'Activo' ? 'bg-emerald-400' : 'bg-rose-400'}`}></span>
                        {emp.estado}
                      </button>
                    </td>
                    <td className="py-4 text-right">
                      <div className="flex justify-end gap-1.5">
                        <button
                          onClick={() => handleOpenEdit(emp)}
                          className="p-1.5 bg-slate-950 hover:bg-slate-850 border border-slate-800 rounded-lg text-slate-400 hover:text-white transition inline-flex items-center"
                          title="Editar Empleado"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteEmployee(emp)}
                          className="p-1.5 bg-slate-950 hover:bg-red-950/40 border border-slate-800 hover:border-red-900/50 rounded-lg text-slate-400 hover:text-red-400 transition inline-flex items-center"
                          title="Eliminar Empleado"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ADD/EDIT MODAL */}
      {showModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fadeIn">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md p-6 shadow-2xl">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-sky-400" />
                {selectedId ? 'Editar Información de Empleado' : 'Registrar Nuevo Empleado'}
              </h3>
              <button
                onClick={() => setShowModal(false)}
                className="text-slate-500 hover:text-white transition p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              {validationError && (
                <div className="bg-rose-500/15 border border-rose-500/30 text-rose-400 p-3 rounded-xl text-xs flex items-center gap-2 animate-fadeIn font-medium">
                  <ShieldAlert className="w-4 h-4 shrink-0 text-rose-400" />
                  <span>{validationError}</span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-1">
                    Nombre
                  </label>
                  <input
                    type="text"
                    placeholder="Ej. Juan"
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 text-white rounded-xl p-3 text-xs outline-none focus:border-slate-700 transition"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-1">
                    Apellido
                  </label>
                  <input
                    type="text"
                    placeholder="Ej. Pérez"
                    value={apellido}
                    onChange={(e) => setApellido(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 text-white rounded-xl p-3 text-xs outline-none focus:border-slate-700 transition"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-1">
                    Teléfono Móvil
                  </label>
                  <input
                    type="tel"
                    placeholder="3001234567"
                    value={telefono}
                    onChange={(e) => setTelefono(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 text-white rounded-xl p-3 text-xs outline-none focus:border-slate-700 transition"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-1">
                    Salario Mensual ($)
                  </label>
                  <input
                    type="number"
                    min="1"
                    placeholder="Ej. 1300000"
                    value={salario}
                    onChange={(e) => setSalario(e.target.value === '' ? '' : Number(e.target.value))}
                    className="w-full bg-slate-950 border border-slate-800 text-white rounded-xl p-3 text-xs outline-none focus:border-slate-700 transition"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-1">
                  Estado Laboral
                </label>
                <select
                  value={estado}
                  onChange={(e: any) => setEstado(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 text-white rounded-xl p-3 text-xs outline-none"
                >
                  <option value="Activo">Activo</option>
                  <option value="Inactivo">Inactivo (Suspendido)</option>
                </select>
              </div>

              {!selectedId && (
                <div className="bg-slate-950 border border-slate-800/80 rounded-xl p-4 space-y-3">
                  <label className="flex items-center gap-2 text-xs font-bold text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={crearUsuario}
                      onChange={(e) => setCrearUsuario(e.target.checked)}
                      className="w-4 h-4 bg-slate-900 rounded border-slate-800"
                    />
                    <span>¿Crear usuario de acceso al sistema?</span>
                  </label>

                  {crearUsuario && (
                    <div className="space-y-3 pt-2 border-t border-slate-800 animate-fadeIn">
                      <div>
                        <label className="block text-[9px] text-slate-500 uppercase font-black tracking-wider mb-1">
                          Correo de Ingreso
                        </label>
                        <input
                          type="email"
                          placeholder="nombre@granizados.com"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          className="w-full bg-slate-900 border border-slate-850 text-white rounded-lg p-2.5 text-xs outline-none"
                          required={crearUsuario}
                        />
                      </div>
                      <div>
                        <label className="block text-[9px] text-slate-500 uppercase font-black tracking-wider mb-1">
                          Contraseña
                        </label>
                        <input
                          type="text"
                          placeholder="123456"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          className="w-full bg-slate-900 border border-slate-850 text-white rounded-lg p-2.5 text-xs outline-none font-mono"
                          required={crearUsuario}
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="flex gap-3 pt-4 border-t border-slate-800/60">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="flex-1 bg-slate-950 border border-slate-800 hover:bg-slate-850 text-slate-300 py-3 rounded-xl text-xs font-bold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex-1 bg-sky-500 hover:bg-sky-600 text-white py-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>Guardar Datos</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DIÁLOGO DE CONFIRMACIÓN DE ELIMINACIÓN DE EMPLEADO */}
      {deleteConfirm && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 z-50">
          <div className="bg-slate-900 border border-slate-850 rounded-3xl w-full max-w-sm p-6 shadow-2xl relative select-none text-white">
            <div className="flex flex-col items-center text-center p-2">
              <div className="w-12 h-12 rounded-full bg-rose-500/10 text-rose-500 flex items-center justify-center mb-4">
                <Trash2 className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-black uppercase tracking-wider mb-2 text-white">
                Confirmar Eliminación
              </h3>
              <p className="text-xs text-slate-400 mb-6">
                ¿Estás seguro de que deseas eliminar permanentemente al empleado <span className="font-bold text-slate-200">"{deleteConfirm.nombre} {deleteConfirm.apellido}"</span>? Esta acción removerá su acceso y se registrará en la auditoría técnica.
              </p>
              
              <div className="flex gap-3 w-full">
                <button
                  type="button"
                  onClick={() => setDeleteConfirm(null)}
                  className="flex-1 py-3 text-xs font-bold rounded-xl bg-slate-950 border border-slate-800 hover:bg-slate-850 text-slate-400 hover:text-white transition cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={executeDeleteEmployee}
                  className="flex-1 py-3 text-xs font-bold rounded-xl bg-red-600 hover:bg-red-500 text-white transition cursor-pointer shadow-lg shadow-red-600/15"
                >
                  Sí, eliminar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
