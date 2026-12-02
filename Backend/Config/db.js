import mysql from 'mysql2/promise';
import 'dotenv/config';
import { dbSsl } from './dbSsl.js';

export const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD ?? process.env.DB_PASS ?? '',
  database: process.env.DB_NAME || 'visit_balayan',
  dateStrings: true, 
  waitForConnections: true,
  connectionLimit: process.env.VERCEL ? 3 : 10,
  ssl: dbSsl(),
});
