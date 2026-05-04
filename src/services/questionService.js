import Question from '../models/Question.js';
import Answer from '../models/Answer.js';
import Tag from '../models/Tag.js';
import { handleVote } from './voteService.js';
import { createAppError } from '../utils/createAppError.js';

export const getAllQuestionsService = async () => {
    const questions = await Question.find({})
        .populate({ path: 'author', select: 'name' })
        .populate('tags')

    if (!questions || questions.length === 0) {
        throw createAppError('No questions found', 404);
    }

    const questionsWithAnswerCount = await Promise.all(
        questions.map(async (q) => {
            const answerCount = await Answer.countDocuments({ questionId: q._id });
            return { ...q.toObject(), answerCount };
        })
    );

    return questionsWithAnswerCount;
};

export const getQuestionByIdService = async (id) => {
    const question = await Question.findByIdAndUpdate(
        id,
        { $inc: { views: 1 } },
        { new: true }
    )
        .populate({ path: 'author', select: 'name' })
        .populate('tags');

    if (!question) {
        throw createAppError('Question not found', 404);
    }

    const answers = await Answer.find({ questionId: id })
        .populate({ path: 'author', select: 'name' })

    return { ...question.toObject(), answers };
};

export const createQuestionService = async ({ title, description, tags, author }) => {
    // Process tags: split by comma, trim, and resolve to IDs
    const tagList = tags.split(',').map(tag => tag.trim().toLowerCase()).filter(tag => tag.length > 0);
    
    const tagIds = await Promise.all(
        tagList.map(async (name) => {
            let tag = await Tag.findOne({ name });
            if (!tag) {
                tag = await Tag.create({ name });
            }
            return tag._id;
        })
    );

    const question = await Question.create({
        title,
        description,
        tags: tagIds,
        author
    });

    return question;
};

export const updateQuestionService = async (id, title, description, tags, loggedInUser) => {
    const question = await Question.findById(id);

    if (!question) {
        throw createAppError('Question not found', 404);
    }

    // Authorization: Owner or Admin
    if (question.author.toString() !== loggedInUser.id.toString() && !loggedInUser.isAdmin) {
        throw createAppError('You are not authorized to update this question', 403);
    }

    // Process tags similar to createQuestionService
    let tagIds = question.tags;
    if (tags !== undefined) {
        const tagList = tags.split(',').map(tag => tag.trim().toLowerCase()).filter(tag => tag.length > 0);
        tagIds = await Promise.all(
            tagList.map(async (name) => {
                let tag = await Tag.findOne({ name });
                if (!tag) {
                    tag = await Tag.create({ name });
                }
                return tag._id;
            })
        );
    }

    const updatedQuestion = await Question.findByIdAndUpdate(
        id,
        {
            title: title || question.title,
            description: description || question.description,
            tags: tagIds
        },
        { new: true, runValidators: true }
    ).populate('tags');

    return updatedQuestion;
};

export const deleteQuestionService = async (id, loggedInUser) => {
    const question = await Question.findById(id);

    if (!question) {
        throw createAppError('Question not found', 404);
    }

    // Authorization: Owner or Admin
    if (question.author.toString() !== loggedInUser.id.toString() && !loggedInUser.isAdmin) {
        throw createAppError('You are not authorized to delete this question', 403);
    }

    // Delete all answers associated with the question
    await Answer.deleteMany({ questionId: id });

    // Delete the question
    await Question.findByIdAndDelete(id);

    return { message: 'Question and its answers deleted successfully' };
};

export const upvoteQuestionService = async (questionId, userId) => {
    const updatedQuestion = await handleVote(Question, questionId, userId, 'upvote');
    if (!updatedQuestion) {
        throw createAppError('Upvote failed', 400);
    }
    return updatedQuestion;
};

export const downvoteQuestionService = async (questionId, userId) => {
    const updatedQuestion = await handleVote(Question, questionId, userId, 'downvote');
    if (!updatedQuestion) {
        throw createAppError('Downvote failed', 400);
    }
    return updatedQuestion;
};
