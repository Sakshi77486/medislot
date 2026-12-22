import type { User, ClinicMember } from "../generated/prisma/client.js";

declare global {
  namespace Express {
    interface Request {
      authUser?: User;
      authMembership?: ClinicMember;
    }
  }
}

export {};
