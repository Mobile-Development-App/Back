import { User } from "../models/user";

declare global {
  namespace Express {
    interface Request {
      uid?: string;
      storeId?: string;
      user?: User;
    }
  }
}
