import { useCallback, useEffect, useState } from 'react'
import { useMsal } from '@azure/msal-react'
import { createApiClient } from '../api/apiClient'

const MODULES = {
  Auditoría: { path: '/api/audit/events', empty: 'No hay eventos de auditoría.' },
  Catálogo: { path: '/api/catalog', empty: 'No hay productos en el catálogo.' },
  Envíos: { path: '/api/shipments', empty: 'No hay envíos registrados.' },
  Notificaciones: { path: '/api/notifications', empty: 'No hay notificaciones registradas.' },
  Reportes: { path: '/api/reports', empty: 'No hay reportes disponibles.' },
}

const COLUMNS = {
  Auditoría: ['id', 'actor', 'type', 'source', 'createdAt'],
  Catálogo: ['id', 'nombre', 'descripcion', 'precio', 'stock', 'activo'],
  Envíos: ['id', 'productId', 'recipientName', 'originAddress', 'destinationAddress', 'status'],
  Notificaciones: ['id', 'envioId', 'destinatario', 'mensaje', 'canal', 'enviada', 'creadoEn'],
  Reportes: ['id', 'nombre', 'descripcion', 'generadoEn'],
}

const EDITABLE_FIELDS = {
  Catálogo: [
    { name: 'nombre', label: 'Nombre', required: true },
    { name: 'descripcion', label: 'Descripción', required: true },
    { name: 'precio', label: 'Precio', type: 'number', min: '0', step: '0.01', required: true },
    { name: 'stock', label: 'Stock', type: 'number', min: '0', step: '1', required: true },
  ],
  Envíos: [
    { name: 'productId', label: 'ID del producto', required: true },
    { name: 'recipientName', label: 'Destinatario', required: true },
    { name: 'originAddress', label: 'Dirección de origen', required: true },
    { name: 'destinationAddress', label: 'Dirección de destino', required: true },
  ],
  Notificaciones: [
    { name: 'shipmentId', label: 'ID del envío', required: true },
    { name: 'destinatario', label: 'Destinatario', required: true },
    { name: 'mensaje', label: 'Mensaje', required: true, multiline: true },
    { name: 'canal', label: 'Canal', type: 'select', options: ['EMAIL', 'SMS', 'PUSH'] },
  ],
  Reportes: [
    { name: 'nombre', label: 'Nombre', required: true },
    { name: 'descripcion', label: 'Descripción', required: true, multiline: true },
  ],
}

const COLUMN_LABELS = {
  id: 'ID',
  productId: 'Producto',
  recipientName: 'Destinatario',
  originAddress: 'Dirección de origen',
  destinationAddress: 'Dirección de destino',
  status: 'Estado',
  actor: 'Usuario',
  type: 'Tipo',
  source: 'Origen',
  createdAt: 'Creado',
  nombre: 'Nombre',
  descripcion: 'Descripción',
  precio: 'Precio',
  stock: 'Stock',
  activo: 'Activo',
  envioId: 'Envío',
  destinatario: 'Destinatario',
  mensaje: 'Mensaje',
  canal: 'Canal',
  enviada: 'Enviada',
  generadoEn: 'Fecha',
  creadoEn: 'Fecha',
}

const SHIPMENT_STATUSES = ['CREADO', 'EN_PREPARACION', 'EN_RUTA', 'ENTREGADO', 'CANCELADO']
const displayColumn = (column) => COLUMN_LABELS[column] ?? column.charAt(0).toUpperCase() + column.slice(1)

const displayValue = (value, column) => {
  if (value === null || value === undefined) return '-'
  if (column === 'generadoEn' || column === 'creadoEn' || column === 'createdAt') {
    return String(value).replace('T', ' ').slice(0, 16)
  }
  if (typeof value === 'boolean') return value ? 'Sí' : 'No'
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}

const toFormValues = (record, fields) => Object.fromEntries(
  fields.map(({ name }) => [name, record?.[name] == null ? '' : String(record[name])])
)

export const ModulePage = ({ title, description }) => {
  const { instance, accounts } = useMsal()
  const [records, setRecords] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [formError, setFormError] = useState('')
  const [form, setForm] = useState(null)
  const [editingId, setEditingId] = useState(null)
  const [statusChanges, setStatusChanges] = useState({})
  const module = MODULES[title]
  const fields = EDITABLE_FIELDS[title]
  const isReportes = title === 'Reportes'
  const isShipments = title === 'Envíos'
  const isCatalog = title === 'Catálogo'
  const isEditable = Boolean(fields)
  const isCreatable = isEditable
  const isDeletable = isEditable

  const request = useCallback(
    (path, options) => {
      const account = instance.getActiveAccount() ?? accounts[0]
      return createApiClient(instance, account)(path, options)
    },
    [accounts, instance],
  )

  const loadRecords = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await request(module.path)
      setRecords(Array.isArray(data) ? data : [])
    } catch (requestError) {
      setError('No fue posible cargar los datos del módulo.')
      console.error(`Error cargando ${title}:`, requestError)
    } finally {
      setLoading(false)
    }
  }, [module.path, request, title])

  useEffect(() => {
    let active = true
    async function loadInitialRecords() {
      try {
        const data = await request(module.path)
        if (active) setRecords(Array.isArray(data) ? data : [])
      } catch (requestError) {
        if (active) setError('No fue posible cargar los datos del módulo.')
        console.error(`Error cargando ${title}:`, requestError)
      } finally {
        if (active) setLoading(false)
      }
    }

    loadInitialRecords()
    return () => { active = false }
  }, [module.path, request, title])

  const openCreateForm = () => {
    setEditingId(null)
    const values = toFormValues(null, fields)
    if (title === 'Notificaciones') values.canal = 'EMAIL'
    setForm(values)
    setFormError('')
  }

  const openEditForm = (record) => {
    setEditingId(record.id)
    setForm(toFormValues(record, fields))
    setFormError('')
  }

  const closeForm = () => {
    setForm(null)
    setEditingId(null)
    setFormError('')
  }

  const saveRecord = async (event) => {
    event.preventDefault()
    setSaving(true)
    setFormError('')
    try {
      const body = { ...form }
      if (title === 'Catálogo') {
        body.name = body.nombre
        body.description = body.descripcion
        body.price = Number(body.precio)
        body.stock = Number(body.stock)
        delete body.nombre
        delete body.descripcion
        delete body.precio
      } else if (title === 'Notificaciones') {
        body.recipient = body.destinatario
        body.message = body.mensaje
        delete body.destinatario
        delete body.mensaje
      } else if (isReportes) {
        body.name = body.nombre
        body.description = body.descripcion
        delete body.nombre
        delete body.descripcion
      }

      const path = editingId ? `${module.path}/${editingId}` : module.path
      const method = editingId ? 'PATCH' : 'POST'
      await request(path, { method, body: JSON.stringify(body) })
      closeForm()
      await loadRecords()
    } catch (requestError) {
      setFormError(requestError.message || 'No se pudo guardar el registro.')
      console.error(`Error guardando ${title}:`, requestError)
    } finally {
      setSaving(false)
    }
  }

  const deleteRecord = async (record) => {
    if (!window.confirm(`¿Eliminar este registro de ${title.toLowerCase()}?`)) return
    setError('')
    try {
      await request(`${module.path}/${record.id}`, { method: 'DELETE' })
      await loadRecords()
    } catch (requestError) {
      setError(requestError.message || 'No se pudo eliminar el registro.')
      console.error(`Error eliminando ${title}:`, requestError)
    }
  }

  const updateShipmentStatus = async (record) => {
    const status = statusChanges[record.id] ?? record.status
    if (status === record.status) return
    setError('')
    try {
      await request(`${module.path}/${record.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      })
      await loadRecords()
    } catch (requestError) {
      setError(requestError.message || 'No se pudo actualizar el estado del envío.')
      console.error('Error actualizando estado del envío:', requestError)
    }
  }

  const columns = COLUMNS[title] ?? (records.length ? Object.keys(records[0]) : [])

  return (
    <main className="dashboard-page">
      <div className="dashboard-shell">
        <section className={`module-page-content${isReportes || isShipments || isCatalog || title === 'Notificaciones' ? ' module-page-content-wide' : ''}`}>
          <p className="dashboard-eyebrow">Módulo RutaExpress</p>
          <div className="module-title-row">
            <div>
              <h1>{title}</h1>
              <p>{description}</p>
            </div>
            {isCreatable && (
              <button className="btn btn-primary" type="button" onClick={openCreateForm}>
                Crear {title === 'Envíos'
                  ? 'envío'
                  : title === 'Notificaciones'
                    ? 'notificación'
                    : isReportes
                      ? 'reporte'
                      : 'producto'}
              </button>
            )}
          </div>

          {error && <div className="dashboard-alert" role="alert">{error}</div>}
          {form && (
            <form className="dashboard-panel module-form" onSubmit={saveRecord}>
              <h2>{editingId ? 'Editar registro' : 'Crear registro'}</h2>
              <div className="module-form-grid">
                {fields.map((field) => (
                  <label className={field.multiline ? 'module-form-field module-form-field-wide' : 'module-form-field'} key={field.name}>
                    <span>{field.label}</span>
                    {field.type === 'select' ? (
                      <select
                        className="form-select"
                        value={form[field.name]}
                        onChange={(event) => setForm({ ...form, [field.name]: event.target.value })}
                      >
                        {field.options.map((option) => <option key={option} value={option}>{option}</option>)}
                      </select>
                    ) : field.multiline ? (
                      <textarea
                        className="form-control"
                        value={form[field.name]}
                        required={field.required}
                        onChange={(event) => setForm({ ...form, [field.name]: event.target.value })}
                        rows={3}
                      />
                    ) : (
                      <input
                        className="form-control"
                        type={field.type ?? 'text'}
                        min={field.min}
                        step={field.step}
                        value={form[field.name]}
                        required={field.required}
                        onChange={(event) => setForm({ ...form, [field.name]: event.target.value })}
                      />
                    )}
                  </label>
                ))}
              </div>
              {formError && <div className="dashboard-alert" role="alert">{formError}</div>}
              <div className="module-form-actions">
                <button className="btn btn-primary" type="submit" disabled={saving}>
                  {saving ? 'Guardando...' : 'Guardar'}
                </button>
                <button className="btn btn-outline-secondary" type="button" onClick={closeForm} disabled={saving}>
                  Cancelar
                </button>
              </div>
            </form>
          )}

          {loading && <div className="dashboard-loading">Cargando datos...</div>}
          {!loading && !error && !records.length && <div className="dashboard-panel">{module.empty}</div>}
          {!loading && !error && records.length > 0 && (
            <div className={isReportes ? '' : 'dashboard-panel'}>
              <div className="table-responsive">
                <table className="table table-striped align-middle module-table">
                  <thead><tr>
                    {columns.map((column) => <th key={column}>{displayColumn(column)}</th>)}
                    {isEditable && <th>Acciones</th>}
                  </tr></thead>
                  <tbody>{records.map((record, index) => (
                    <tr key={record.id ?? index}>
                      {columns.map((column) => (
                        <td key={column} className={column === 'id' ? 'module-id-cell' : undefined}>
                          {column === 'id' ? String(record.id ?? index + 1) : displayValue(record[column], column)}
                        </td>
                      ))}
                      {isEditable && (
                        <td className="module-actions-cell">
                          {isShipments && (
                            <div className="module-status-action">
                              <select
                                aria-label={`Nuevo estado para envío ${record.id}`}
                                className="form-select form-select-sm"
                                value={statusChanges[record.id] ?? record.status}
                                onChange={(event) => setStatusChanges({ ...statusChanges, [record.id]: event.target.value })}
                              >
                                {SHIPMENT_STATUSES.map((status) => <option key={status} value={status}>{status}</option>)}
                              </select>
                              <button className="btn btn-sm btn-outline-primary" type="button" onClick={() => updateShipmentStatus(record)}>
                                Estado
                              </button>
                            </div>
                          )}
                          <button className="btn btn-sm btn-outline-secondary" type="button" onClick={() => openEditForm(record)}>
                            Editar
                          </button>
                          {isDeletable && (
                            <button className="btn btn-sm btn-outline-danger" type="button" onClick={() => deleteRecord(record)}>
                              Eliminar
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      </div>
    </main>
  )
}
