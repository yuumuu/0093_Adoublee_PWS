const express = require('express');
const configController = require('../controllers/config.controller');
const authenticate = require('../middlewares/auth.middleware');

const router = express.Router();

router.use(authenticate);

router.get('/', configController.index);
router.post('/', configController.store);
router.get('/:id', configController.show);
router.patch('/:id', configController.update);
router.delete('/:id', configController.destroy);

module.exports = router;
