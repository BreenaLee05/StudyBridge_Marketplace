
/**
 * Reference: Week 4 Lecture: Middleware & the Express Request Pipeline
 */
export function requireRole(...allowedRoles) {
    return (req, res, next) => {
        if (!allowedRoles.includes(req.user.role)) {
            return res.status(403).json({ error: `Only ${allowedRoles.join(" or ")} may perform this action` });
        }
        next();
    };
}