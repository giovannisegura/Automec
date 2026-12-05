const fs = require('fs');

/**
 * Parte de app.json y le añade lo que depende de archivos que pueden no existir.
 * Las notificaciones en Android necesitan google-services.json (se descarga de Firebase);
 * mientras no esté, la app se compila igual, solo que sin notificaciones.
 */
module.exports = ({ config }) => {
  if (fs.existsSync('./google-services.json')) {
    config.android = { ...config.android, googleServicesFile: './google-services.json' };
  }
  return config;
};
