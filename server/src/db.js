import mongoose from 'mongoose';
import * as models from './models/index.js';

export async function connect(uri) {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10_000 });
  // The unique indexes enforce real rules, so they must exist before any request.
  await Promise.all(Object.values(models).filter((m) => m?.init).map((m) => m.init()));
}
export const disconnect = () => mongoose.disconnect();
