import { useEffect, useState } from 'react'
import { useMsal } from '@azure/msal-react'
import { createApiClient } from '../api/apiClient'

export function UsuariosPage() {
    const { instance, accounts } = useMsal()

    const [usuarios, setUsuarios] = useState([])
    const [cargando, setCargando] = useState(true)
    const [error, setError] = useState(null)

    const [mostrarFormulario, setMostrarFormulario] = useState(false)
    const [nuevoUsuario, setNuevoUsuario] = useState({ nombre: '', email: '', rol: 'CLIENTE', empresaId: null })
    const [usuarioEditando, setUsuarioEditando] = useState(null)
    const [datosEdicion, setDatosEdicion] = useState({ nombre: '', email: '' })
    const [empresas, setEmpresas] = useState([])

    async function cargarUsuarios() {
        try {
            setCargando(true)
            setError(null)

            const account = instance.getActiveAccount() ?? accounts[0]
            const data = await createApiClient(instance, account)('/api/usuarios')
            const empresasData = await createApiClient(instance, account)('/api/auth/companies')
            setUsuarios(data)
            setEmpresas(empresasData.filter((empresa) => empresa.activa !== false))
        } catch (error) {
            console.error(error)
            setError(error.message)
        } finally {
            setCargando(false)
        }
    }

    async function actualizarEstado(id, estado) {
        try {
            const account = instance.getActiveAccount() ?? accounts[0]
            await createApiClient(instance, account)(`/api/usuarios/${id}/estado`, {
                method: 'PATCH',
                body: JSON.stringify({ estado }),
            })
            await cargarUsuarios()
        } catch (error) {
            console.error(error)
            alert(error.message)
        }
    }

    function editarUsuario(usuario) {
        setUsuarioEditando(usuario.id)
        setDatosEdicion({ nombre: usuario.nombre, email: usuario.email })
        setMostrarFormulario(false)
    }

    useEffect(() => {
        cargarUsuarios()
    }, [])

    if (cargando) {
        return <><div className='dashboard-page'><div className="container py-5">Cargando usuarios...</div></div></>
    }

    if (error) {
        return (
            <div className='dashboard-page'>
                <div className="container py-5">
                    <div className="alert alert-danger">
                        {error}
                    </div>
                </div>
            </div>
        )
    }

    async function crearUsuario(e) {
        e.preventDefault()
        if (nuevoUsuario.rol !== 'ADMIN' && !nuevoUsuario.empresaId) {
            alert('Selecciona una empresa para este rol.')
            return
        }
        try {
            const account = instance.getActiveAccount() ?? accounts[0]
            await createApiClient(instance, account)('/api/usuarios', {
                method: 'POST',
                body: JSON.stringify({
                    ...nuevoUsuario,
                    empresaId: nuevoUsuario.rol === 'ADMIN' ? null : Number(nuevoUsuario.empresaId),
                }),
            })
            setNuevoUsuario({ nombre: '', email: '', rol: 'CLIENTE', empresaId: null })
            setMostrarFormulario(false)
            await cargarUsuarios()
        } catch (error) {
            alert(error.message)
        }
    }

    async function guardarEdicion(e) {
        e.preventDefault()
        try {
            const account = instance.getActiveAccount() ?? accounts[0]
            await createApiClient(instance, account)(`/api/usuarios/${usuarioEditando}`, {
                method: 'PATCH',
                body: JSON.stringify(datosEdicion),
            })
            setUsuarioEditando(null)
            await cargarUsuarios()
        } catch (error) {
            alert(error.message)
        }
    }

    return (
        <div className='dashboard-page'>
            <div className="container py-5">
                <h2 className="mb-4">Gestión de Usuarios</h2>

                <button className="btn btn-primary mb-3" onClick={() => setMostrarFormulario(!mostrarFormulario)}>
                    Crear usuario
                </button>

                {mostrarFormulario && (
                    <form onSubmit={crearUsuario} className="card card-body mb-4">
                        <input className="form-control mb-2" placeholder="Nombre" value={nuevoUsuario.nombre}
                            onChange={(e) => setNuevoUsuario({ ...nuevoUsuario, nombre: e.target.value })} required />

                        <input className="form-control mb-2" type="email" placeholder="Correo" value={nuevoUsuario.email}
                            onChange={(e) => setNuevoUsuario({ ...nuevoUsuario, email: e.target.value })} required />

                        <select className="form-select mb-3" value={nuevoUsuario.rol}
                            onChange={(e) => setNuevoUsuario({ ...nuevoUsuario, rol: e.target.value, empresaId: e.target.value === 'ADMIN' ? null : nuevoUsuario.empresaId })}>
                            <option value="ADMIN">ADMIN</option>
                            <option value="DESPACHADOR">DESPACHADOR</option>
                            <option value="CLIENTE">CLIENTE</option>
                            <option value="AUDITOR">AUDITOR</option>
                        </select>

                        {nuevoUsuario.rol !== 'ADMIN' && (
                            <select className="form-select mb-3" value={nuevoUsuario.empresaId ?? ''}
                                onChange={(e) => setNuevoUsuario({ ...nuevoUsuario, empresaId: Number(e.target.value) })} required>
                                <option value="">Selecciona una empresa</option>
                                {empresas.map((empresa) => (
                                    <option key={empresa.id} value={empresa.id}>{empresa.nombre}</option>
                                ))}
                            </select>
                        )}

                        <button className="btn btn-success" type="submit">Guardar usuario</button>
                    </form>
                )}

                {usuarioEditando !== null && (
                    <form onSubmit={guardarEdicion} className="card card-body mb-4">
                        <h3 className="h5">Editar usuario</h3>
                        <input
                            className="form-control mb-2"
                            placeholder="Nombre"
                            value={datosEdicion.nombre}
                            onChange={(e) => setDatosEdicion({ ...datosEdicion, nombre: e.target.value })}
                            required
                        />
                        <input
                            className="form-control mb-3"
                            type="email"
                            placeholder="Correo"
                            value={datosEdicion.email}
                            onChange={(e) => setDatosEdicion({ ...datosEdicion, email: e.target.value })}
                            required
                        />
                        <div className="d-flex gap-2">
                            <button className="btn btn-success" type="submit">Guardar cambios</button>
                            <button className="btn btn-outline-secondary" type="button" onClick={() => setUsuarioEditando(null)}>
                                Cancelar
                            </button>
                        </div>
                    </form>
                )}

                <div className="table-responsive">
                    <table className="table table-striped align-middle">
                        <thead>
                            <tr>
                                <th>Nombre</th>
                                <th>Correo</th>
                                <th>Rol</th>
                                <th>Estado</th>
                                <th>Acciones</th>
                            </tr>
                        </thead>

                        <tbody>
                            {usuarios.map((usuario) => (
                                <tr key={usuario.id}>
                                    <td>{usuario.nombre}</td>
                                    <td>{usuario.email}</td>
                                    <td>{usuario.rol}</td>
                                    <td>{usuario.estado}</td>

                                    <td>
                                        <button className="btn btn-sm btn-outline-primary me-2" onClick={() => editarUsuario(usuario)}>
                                            Editar
                                        </button>
                                        {usuario.estado === 'INACTIVO' ? (
                                            <button
                                                className="btn btn-sm btn-outline-success"
                                                onClick={() => actualizarEstado(usuario.id, 'ACTIVO')}
                                            >
                                                Activar
                                            </button>
                                        ) : (
                                            <button
                                                className="btn btn-sm btn-outline-danger"
                                                onClick={() => actualizarEstado(usuario.id, 'INACTIVO')}
                                            >
                                                Desactivar
                                            </button>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    )
}