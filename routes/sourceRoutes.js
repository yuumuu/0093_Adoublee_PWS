const express = require('express');
const sourceController = require('../controllers/sourceController');
const authMiddleware = require('../middleware/authMiddleware');
const { uploadSingleFile } = require('../middleware/uploadMiddleware');

const router = express.Router();

router.use(authMiddleware);

router.get('/', sourceController.index);
router.post('/', uploadSingleFile, sourceController.store);
router.get('/:id', sourceController.show);
router.patch('/:id', sourceController.update);
router.delete('/:id', sourceController.destroy);

module.exports = router;
