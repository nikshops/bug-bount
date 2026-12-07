module.exports = {
  apps: [
    {
      name: 'novacart-api',
      cwd: '/var/www/novacart/backend',
      script: 'src/server.js',
      instances: 1, // Single instance recommended when SQLite is the primary database
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '512M',
      env: {
        NODE_ENV: 'production',
        PORT: 4000,
      },
      error_file: '/var/www/novacart/backend/logs/pm2-error.log',
      out_file: '/var/www/novacart/backend/logs/pm2-out.log',
      time: true,
    },
  ],
};
