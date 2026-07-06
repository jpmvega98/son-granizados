export function requireAdmin(req: any, res: any, next: any) {
  if (!req.user) {
    return res.status(401).json({ error: 'No autorizado. Autenticación requerida.' });
  }
  if (req.user.rol !== 'Admin') {
    return res.status(403).json({ error: 'Acceso denegado: Se requieren privilegios de Administrador' });
  }
  next();
}
