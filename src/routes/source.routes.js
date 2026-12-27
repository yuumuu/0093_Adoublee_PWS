const express = require('express');
const sourceController = require('../controllers/source.controller');
const authenticate = require('../middlewares/auth.middleware');
const { uploadSingleFile } = require('../middlewares/upload.middleware');

const router = express.Router();

router.use(authenticate);

router.get('/', sourceController.index);
router.post('/', uploadSingleFile, sourceController.store);
router.get('/:id', sourceController.show);
router.patch('/:id', sourceController.update);
router.delete('/:id', sourceController.destroy);

module.exports = router;
