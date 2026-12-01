// pm2 start deploy/ecosystem.config.cjs && pm2 save && pm2 startup
module.exports = {
  apps: [
    {
      name: 'cartel-cms',
      cwd: __dirname + '/..',
      script: 'node_modules/next/dist/bin/next',
      args: 'start -p 3000',
      env: { NODE_ENV: 'production', PORT: '3000', NODE_OPTIONS: '--no-deprecation' },
      max_memory_restart: '1G',
    },
  ],
}
