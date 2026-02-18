// Base path for GitHub Pages: https://<user>.github.io/<repo>/
// Set PAGES_BASE_PATH=/your-repo-name/ in CI; leave unset for local dev (root).
const baseUrl = process.env.PAGES_BASE_PATH || '';

module.exports = ({ config }) => ({
  ...config,
  experiments: {
    ...config.experiments,
    baseUrl: baseUrl.endsWith('/') ? baseUrl : baseUrl ? `${baseUrl}/` : '',
  },
});
