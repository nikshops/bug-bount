const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const morgan = require('morgan');
const env = require('./config/env');
const logger = require('./config/logger');
const routes = require('./routes');
const { apiGeneralLimiter } = require('./middleware/rateLimit');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

const app = express();

app.set('trust proxy', 1);

// CORS middleware reflecting requesting origin for cross-origin API testing
app.use(
  cors({
    origin: true,
    credentials: true,
    exposedHeaders: ['X-Cache', 'X-Cache-TTL', 'X-Cache-Store', 'X-Cart-Session', 'X-App-Version'],
  })
);

app.use((req, res, next) => {
  res.setHeader('X-App-Version', 'NovaCart-API/1.4.2-sqlite');
  next();
});

app.use(cookieParser());
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

if (env.nodeEnv !== 'test') {
  app.use(
    morgan('combined', {
      stream: {
        write: (message) => logger.info(message.trim()),
      },
    })
  );
}

app.use('/api', apiGeneralLimiter);
app.use('/api', routes);

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
