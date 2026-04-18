import { Request, Response, NextFunction } from "express";
import { supabase } from "../config/supabase";

interface AuthRequest extends Request {
  userId?: string;
  tenantId?: string;
}

/**
 * Authentication middleware with role-based access control
 */
export const authMiddleware = (allowedRoles: string[] = []) => {
  return async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const token = req.headers.authorization?.split("Bearer ")[1];
      if (!token) {
        return res.status(401).json({ error: "No token provided" });
      }

      const { data: { user }, error } = await supabase.auth.getUser(token);
      if (error || !user) {
        return res.status(401).json({ error: "Invalid token" });
      }

      // Get user profile for tenant and role
      const { data: profile, error: profileError } = await supabase
        .from("app_8d14_profiles")
        .select("tenant_id, role")
        .eq("user_id", user.id)
        .single();

      if (profileError || !profile) {
        return res.status(403).json({ error: "No profile found" });
      }

      if (allowedRoles.length > 0 && !allowedRoles.includes(profile.role)) {
        return res.status(403).json({ error: "Insufficient permissions" });
      }

      req.userId = user.id;
      req.tenantId = profile.tenant_id;
      next();
    } catch (error) {
      console.error("Auth middleware error:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  };
};