// The single Prisma client for the whole app. Import it as: import prisma from '../db/index.js'
// Prisma 7 needs a driver adapter. PrismaPg uses the pooled DATABASE_URL (the -pooler host).
// Migrations use DIRECT_URL instead; see prisma.config.js.
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.ts';

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

export default prisma;
