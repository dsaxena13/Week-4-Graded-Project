import express from 'express';
import {
    updateAnswer,
    deleteAnswer,
    upvoteAnswer,
    downvoteAnswer
} from '../controllers/answerController.js';
import authenticate from '../middleware/authHandler.js';

const router = express.Router();

// Protected Routes
router.put('/:id', authenticate, updateAnswer);
router.delete('/:id', authenticate, deleteAnswer);
router.post('/:id/upvote', authenticate, upvoteAnswer);
router.post('/:id/downvote', authenticate, downvoteAnswer);

export default router;
