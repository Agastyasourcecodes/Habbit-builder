import AdminSettings from "../models/AdminSettings.js";

export function adminAccess(user, settings) {
  const isOwner = Boolean(settings && String(settings.owner) === String(user._id));
  return { isOwner, isAdmin: isOwner || user.role === "admin", canClaim: !settings, requestStatus: user.adminRequest || "none" };
}
export const requireAdmin = async (req, res, next) => {
  try {
    req.adminAccess = adminAccess(req.user, await AdminSettings.findById("admin-owner"));
    if (!req.adminAccess.isAdmin) return res.status(403).json({ message: "Admin access is required" });
    next();
  } catch { res.status(503).json({ message: "Could not verify admin access. Please try again." }); }
};
export const requireOwner = (req, res, next) => {
  if (!req.adminAccess.isOwner) return res.status(403).json({ message: "Only the first admin can manage admin access" });
  next();
};
