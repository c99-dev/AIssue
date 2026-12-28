import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import morgan from 'morgan';
import config from './config.js';
import Database from './database/database.js';
import errorHandler, { notFoundHandler } from './middlewares/errorHandler.js';
import { generalLimit } from './middlewares/rateLimit.js';
import routes from './routes/index.js';

const app = express();
app.disable('x-powered-by');
// 같은 서버의 nginx가 넘긴 X-Forwarded-For만 믿고 접속자 IP를 구한다.
app.set('trust proxy', ['loopback', 'uniquelocal']);

app.get('/healthz', async (req, res) => {
  await Database.query('SELECT 1');
  res.json({ status: 'ok' });
});

// OAuth 코드가 남지 않게 쿼리 문자열을 뺀 경로만 기록한다.
morgan.token('path', (req) => req.originalUrl.split('?')[0]);
app.use(morgan(':method :path :status :response-time ms'));
app.use(generalLimit);
app.use(cors({ origin: config.frontendUrl, credentials: true }));
app.use(cookieParser());
app.use(express.json());

app.use(routes);
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
