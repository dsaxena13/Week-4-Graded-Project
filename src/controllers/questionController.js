import * as questionService from '../services/questionService.js';

export const getAllQuestions = async (req, res) => {
    const questions = await questionService.getAllQuestionsService();
    res.status(200).json({
        success: true,
        message: 'Questions fetched successfully',
        data: questions
    });
};

export const getQuestionById = async (req, res) => {
    const { id } = req.params;
    const question = await questionService.getQuestionByIdService(id);
    res.status(200).json({
        success: true,
        message: 'Question fetched successfully',
        data: question
    });
};

export const createQuestion = async (req, res) => {
    const { title, description, tags } = req.body;
    const author = req.user.id;
    const question = await questionService.createQuestionService({ title, description, tags, author });
    res.status(201).json({
        success: true,
        message: 'Question created successfully',
        data: question
    });
};

export const updateQuestion = async (req, res) => {
    const { id } = req.params;
    const { title, description, tags } = req.body;
    const loggedInUser = req.user;
    const updatedQuestion = await questionService.updateQuestionService(id, title, description, tags, loggedInUser);
    res.status(200).json({
        success: true,
        message: 'Question updated successfully',
        data: updatedQuestion
    });
};

export const deleteQuestion = async (req, res) => {
    const { id } = req.params;
    const loggedInUser = req.user;
    const result = await questionService.deleteQuestionService(id, loggedInUser);
    res.status(200).json({
        success: true,
        message: result.message,
        data: null
    });
};

export const upvoteQuestion = async (req, res) => {
    const { id } = req.params;
    const userId = req.user.id;
    const updatedQuestion = await questionService.upvoteQuestionService(id, userId);
    res.status(200).json({
        success: true,
        message: 'Question upvoted successfully',
        data: updatedQuestion
    });
};

export const downvoteQuestion = async (req, res) => {
    const { id } = req.params;
    const userId = req.user.id;
    const updatedQuestion = await questionService.downvoteQuestionService(id, userId);
    res.status(200).json({
        success: true,
        message: 'Question downvoted successfully',
        data: updatedQuestion
    });
};