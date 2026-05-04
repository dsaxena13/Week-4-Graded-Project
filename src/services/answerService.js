import Answer from '../models/Answer.js';
import { handleVote } from './voteService.js';
import { createAppError } from '../utils/createAppError.js';

export const getAnswersByQuestionIdService = async (questionId) => {
    const answers = await Answer.find({ questionId })
        .populate({ path: 'author', select: 'name' })

    if (!answers || answers.length === 0) {
        throw createAppError('No answers found for this question', 404);
    }

    return answers;
};

export const createAnswerService = async ({ questionId, answerText, author }) => {
    const answer = await Answer.create({
        questionId,
        answerText,
        author
    });

    return await Answer.findById(answer._id).populate({ path: 'author', select: 'name' });
};

export const updateAnswerService = async (answerId, answerText, loggedInUser) => {
    const answer = await Answer.findById(answerId);

    if (!answer) {
        throw createAppError('Answer not found', 404);
    }

    // Authorization: Owner or Admin
    if (answer.author.toString() !== loggedInUser.id && !loggedInUser.isAdmin) {
        throw createAppError('You are not authorized to update this answer', 403);
    }

    const updatedAnswer = await Answer.findByIdAndUpdate(
        answerId,
        { answerText },
        { new: true, runValidators: true }
    ).populate({ path: 'author', select: 'name' });

    return updatedAnswer;
};

export const deleteAnswerService = async (answerId, loggedInUser) => {
    const answer = await Answer.findById(answerId);

    if (!answer) {
        throw createAppError('Answer not found', 404);
    }

    // Authorization: Owner or Admin
    if (answer.author.toString() !== loggedInUser.id && !loggedInUser.isAdmin) {
        throw createAppError('You are not authorized to delete this answer', 403);
    }

    await Answer.findByIdAndDelete(answerId);

    return { message: 'Answer deleted successfully' };
};

export const upvoteAnswerService = async (answerId, userId) => {
    const updatedAnswer = await handleVote(Answer, answerId, userId, 'upvote');
    if (!updatedAnswer) {
        throw createAppError('Upvote failed', 400);
    }
    return updatedAnswer;
};

export const downvoteAnswerService = async (answerId, userId) => {
    const updatedAnswer = await handleVote(Answer, answerId, userId, 'downvote');
    if (!updatedAnswer) {
        throw createAppError('Downvote failed', 400);
    }
    return updatedAnswer;
};