import { describe, it, expect, beforeEach } from 'vitest';
import mongoose from 'mongoose';
import Question from '../../../src/models/Question.js';
import User from '../../../src/models/User.js';
import Tag from '../../../src/models/Tag.js';
import Answer from '../../../src/models/Answer.js';
import {
    getAllQuestionsService,
    getQuestionByIdService,
    createQuestionService,
    updateQuestionService,
    deleteQuestionService,
    upvoteQuestionService,
    downvoteQuestionService
} from '../../../src/services/questionService.js';

describe('Question Service Unit Tests', () => {
    let user1, user2, adminUser;

    beforeEach(async () => {
        // Clear collections
        await User.deleteMany({});
        await Question.deleteMany({});
        await Tag.deleteMany({});
        await Answer.deleteMany({});

        // Create test users
        user1 = await User.create({
            name: 'User One',
            email: 'user1@example.com',
            password: 'password123'
        });
        user2 = await User.create({
            name: 'User Two',
            email: 'user2@example.com',
            password: 'password123'
        });
        adminUser = await User.create({
            name: 'Admin User',
            email: 'admin@example.com',
            password: 'password123',
            isAdmin: true
        });
    });

    describe('getAllQuestionsService', () => {
        it('should return all questions with answer count', async () => {
            const tag = await Tag.create({ name: 'javascript' });
            const question = await Question.create({
                title: 'Test Title',
                description: 'Test Description',
                author: user1._id,
                tags: [tag._id]
            });
            await Answer.create({
                questionId: question._id,
                answerText: 'Test Answer',
                author: user2._id
            });

            const result = await getAllQuestionsService();
            expect(result).toHaveLength(1);
            expect(result[0].title).toBe('Test Title');
            expect(result[0].answerCount).toBe(1);
            expect(result[0].author.name).toBe('User One');
            expect(result[0].tags[0].name).toBe('javascript');
        });

        it('should throw 404 if no questions are found', async () => {
            await expect(getAllQuestionsService()).rejects.toMatchObject({
                statusCode: 404,
                message: 'No questions found'
            });
        });

        it('should return multiple questions when present', async () => {
            await Question.create([
                { title: 'Q1', description: 'D1', author: user1._id },
                { title: 'Q2', description: 'D2', author: user2._id }
            ]);
            const result = await getAllQuestionsService();
            expect(result).toHaveLength(2);
        });
    });

    describe('getQuestionByIdService', () => {
        it('should return a question by ID and increment views', async () => {
            const question = await Question.create({
                title: 'Test Title',
                description: 'Test Description',
                author: user1._id
            });

            const result = await getQuestionByIdService(question._id);
            expect(result._id.toString()).toBe(question._id.toString());
            expect(result.views).toBe(1);
            expect(result.answers).toEqual([]);
        });

        it('should include answers in the response', async () => {
            const question = await Question.create({
                title: 'Test Title',
                description: 'Test Description',
                author: user1._id
            });
            await Answer.create({
                questionId: question._id,
                answerText: 'Answer 1',
                author: user2._id
            });

            const result = await getQuestionByIdService(question._id);
            expect(result.answers).toHaveLength(1);
            expect(result.answers[0].answerText).toBe('Answer 1');
        });

        it('should throw 404 if question does not exist', async () => {
            const fakeId = new mongoose.Types.ObjectId();
            await expect(getQuestionByIdService(fakeId)).rejects.toMatchObject({
                statusCode: 404,
                message: 'Question not found'
            });
        });
    });

    describe('createQuestionService', () => {
        it('should create a new question with tags', async () => {
            const questionData = {
                title: 'New Question',
                description: 'New Description',
                tags: 'nodejs, express',
                author: user1._id
            };

            const result = await createQuestionService(questionData);
            expect(result.title).toBe('New Question');
            expect(result.tags).toHaveLength(2);
            
            const tags = await Tag.find({ _id: { $in: result.tags } });
            const tagNames = tags.map(t => t.name);
            expect(tagNames).toContain('nodejs');
            expect(tagNames).toContain('express');
        });

        it('should use existing tags if they already exist', async () => {
            await Tag.create({ name: 'react' });
            const questionData = {
                title: 'React Question',
                description: 'Description',
                tags: 'react, hooks',
                author: user1._id
            };

            await createQuestionService(questionData);
            const totalTags = await Tag.countDocuments();
            expect(totalTags).toBe(2); // 'react' was reused
        });

        it('should throw error if required fields are missing', async () => {
            const incompleteData = {
                title: 'Title',
                tags: 'tag1',
                author: user1._id
            };
            await expect(createQuestionService(incompleteData)).rejects.toThrow();
        });
    });

    describe('updateQuestionService', () => {
        it('should allow author to update the question', async () => {
            const question = await Question.create({
                title: 'Old Title',
                description: 'Old Description',
                author: user1._id
            });

            const result = await updateQuestionService(
                question._id,
                'New Title',
                'New Description',
                'updated, tags',
                { id: user1._id.toString(), isAdmin: false }
            );

            expect(result.title).toBe('New Title');
            expect(result.tags).toHaveLength(2);
        });

        it('should throw 403 if user is not the author or admin', async () => {
            const question = await Question.create({
                title: 'Author Title',
                description: 'Author Description',
                author: user1._id
            });

            await expect(updateQuestionService(
                question._id,
                'Hack Title',
                null,
                null,
                { id: user2._id.toString(), isAdmin: false }
            )).rejects.toMatchObject({
                statusCode: 403,
                message: 'You are not authorized to update this question'
            });
        });

        it('should allow admin to update the question', async () => {
            const question = await Question.create({
                title: 'User Title',
                description: 'User Description',
                author: user1._id
            });

            const result = await updateQuestionService(
                question._id,
                'Admin Override',
                undefined,
                undefined,
                { id: adminUser._id.toString(), isAdmin: true }
            );

            expect(result.title).toBe('Admin Override');
        });
    });

    describe('deleteQuestionService', () => {
        it('should allow author to delete the question and its answers', async () => {
            const question = await Question.create({
                title: 'Title to delete',
                description: 'Description',
                author: user1._id
            });
            await Answer.create({
                questionId: question._id,
                answerText: 'Answer to delete',
                author: user2._id
            });

            const result = await deleteQuestionService(
                question._id,
                { id: user1._id.toString(), isAdmin: false }
            );

            expect(result.message).toBe('Question and its answers deleted successfully');
            const deletedQuestion = await Question.findById(question._id);
            const remainingAnswers = await Answer.find({ questionId: question._id });
            expect(deletedQuestion).toBeNull();
            expect(remainingAnswers).toHaveLength(0);
        });

        it('should throw 403 if unauthorized user tries to delete', async () => {
            const question = await Question.create({
                title: 'Protected',
                description: 'Desc',
                author: user1._id
            });

            await expect(deleteQuestionService(
                question._id,
                { id: user2._id.toString(), isAdmin: false }
            )).rejects.toMatchObject({
                statusCode: 403,
                message: 'You are not authorized to delete this question'
            });
        });

        it('should throw 404 if question to delete is not found', async () => {
            const fakeId = new mongoose.Types.ObjectId();
            await expect(deleteQuestionService(
                fakeId,
                { id: adminUser._id.toString(), isAdmin: true }
            )).rejects.toMatchObject({
                statusCode: 404,
                message: 'Question not found'
            });
        });
    });

    describe('upvoteQuestionService', () => {
        let question;

        beforeEach(async () => {
            question = await Question.create({
                title: 'Vote Target',
                description: 'Desc',
                author: user1._id
            });
        });

        it('should upvote a question successfully', async () => {
            const result = await upvoteQuestionService(question._id, user2._id);
            expect(result.upvotes).toContainEqual(user2._id);
            expect(result.voteCount).toBe(1);
        });

        it('should not change vote if user upvotes again (no toggle)', async () => {
            await upvoteQuestionService(question._id, user2._id);
            const result = await upvoteQuestionService(question._id, user2._id);
            expect(result.upvotes).toContainEqual(user2._id);
            expect(result.voteCount).toBe(1);
        });

        it('should throw error if question does not exist', async () => {
            const fakeId = new mongoose.Types.ObjectId();
            await expect(upvoteQuestionService(fakeId, user2._id)).rejects.toThrow('Document not found');
        });
    });

    describe('downvoteQuestionService', () => {
        let question;

        beforeEach(async () => {
            question = await Question.create({
                title: 'Downvote Target',
                description: 'Desc',
                author: user1._id
            });
        });

        it('should downvote a question successfully', async () => {
            const result = await downvoteQuestionService(question._id, user2._id);
            expect(result.downvotes).toContainEqual(user2._id);
            expect(result.voteCount).toBe(-1);
        });

        it('should not change vote if user downvotes again (no toggle)', async () => {
            await downvoteQuestionService(question._id, user2._id);
            const result = await downvoteQuestionService(question._id, user2._id);
            expect(result.downvotes).toContainEqual(user2._id);
            expect(result.voteCount).toBe(-1);
        });

        it('should throw error if question does not exist', async () => {
            const fakeId = new mongoose.Types.ObjectId();
            await expect(downvoteQuestionService(fakeId, user2._id)).rejects.toThrow('Document not found');
        });
    });
});
