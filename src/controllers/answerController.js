import * as answerService from '../services/answerService.js';

export const getAnswersByQuestionId = async (req, res) => {
    const { questionId } = req.params;
    const answers = await answerService.getAnswersByQuestionIdService(questionId);
    res.status(200).json({
        success: true,
        message: 'Answers fetched successfully',
        data: answers
    });
};

export const createAnswer = async (req, res) => {
    const { questionId } = req.params;
    const { answerText } = req.body;
    const author = req.user.id;

    const answer = await answerService.createAnswerService({ questionId, answerText, author });
    res.status(201).json({
        success: true,
        message: 'Answer created successfully',
        data: answer
    });
};

export const updateAnswer = async (req, res) => {
    const { id: answerId } = req.params;
    const { answerText } = req.body;
    const loggedInUser = req.user;

    const updatedAnswer = await answerService.updateAnswerService(answerId, answerText, loggedInUser);
    res.status(200).json({
        success: true,
        message: 'Answer updated successfully',
        data: updatedAnswer
    });
};

export const deleteAnswer = async (req, res) => {
    const { id: answerId } = req.params;
    const loggedInUser = req.user;

    await answerService.deleteAnswerService(answerId, loggedInUser);
    res.status(200).json({
        success: true,
        message: 'Answer deleted successfully'
    });
};

export const upvoteAnswer = async (req, res) => {
    const { id: answerId } = req.params;
    const userId = req.user.id;
    const updatedAnswer = await answerService.upvoteAnswerService(answerId, userId);
    res.status(200).json({
        success: true,
        message: 'Answer upvoted successfully',
        data: updatedAnswer
    });
};

export const downvoteAnswer = async (req, res) => {
    const { id: answerId } = req.params;
    const userId = req.user.id;
    const updatedAnswer = await answerService.downvoteAnswerService(answerId, userId);
    res.status(200).json({
        success: true,
        message: 'Answer downvoted successfully',
        data: updatedAnswer
    });
};