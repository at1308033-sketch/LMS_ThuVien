const { getVercelServer } = require('../dist/app.setup');

module.exports = async function handler(req, res) {
  const server = await getVercelServer();
  return server(req, res);
};
