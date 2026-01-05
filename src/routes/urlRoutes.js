const express = require('express');
const router = express.Router();
const urlController = require('../controllers/urlController');
const auth = require('../middleware/auth');
const { createLimiter, globalLimiter } = require('../middleware/rateLimiter');

router.post('/api/auth/register', auth.register);
router.post('/api/auth/login', auth.login);

router.get('/:code', 
    globalLimiter.limitByIP.bind(globalLimiter),
    urlController.redirect
);

router.get('/:code/stats', 
    globalLimiter.limitByIP.bind(globalLimiter),
    urlController.stats
);

router.post('/shorten', 
    auth.authenticate, 
    createLimiter.limitByIP.bind(createLimiter),
    urlController.shorten
);


router.post('/api/auth/api-key',
    auth.authenticate, 
    auth.requireAuth, 
    auth.generateApiKey
);

router.get('/api/urls', 
    auth.authenticate,
    auth.requireAuth,
    globalLimiter.limitByIP.bind(globalLimiter),
    urlController.list
);

router.delete('/api/urls/:code',
    auth.authenticate,
    auth.requireAuth,
    urlController.delete
);

router.post('/api/urls/bulk',
    auth.authenticate,
    auth.requireAuth,
    createLimiter.limitByIP.bind(createLimiter),
    urlController.bulkShorten
);

router.post('/api/v1/shorten',
    auth.apiKeyAuth,
    createLimiter.limitByAPIKey.bind(createLimiter),
    urlController.shorten
);

module.exports = router;