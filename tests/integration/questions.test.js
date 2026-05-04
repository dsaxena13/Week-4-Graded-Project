import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import app from '../../src/app.js';
import User from '../../src/models/User.js';
import Question from '../../src/models/Question.js';
import Answer from '../../src/models/Answer.js';
import Tag from '../../src/models/Tag.js';

const JWT_SECRET = process.env.JWT_SECRET || 'test-secret';

describe('Questions API Integration Tests', () => {
    let user;
    let otherUser;
    let userToken;
    let otherUserToken;
    let question;
    let tag;

    const generateToken = (userId, isAdmin = false) => {
        return jwt.sign({ id: userId, isAdmin }, JWT_SECRET, { expiresIn: '1h' });
    };

    beforeEach(async () => {
        await User.deleteMany({});
        await Question.deleteMany({});
        await Answer.deleteMany({});
        await Tag.deleteMany({});

        // Create users
        user = await User.create({
            name: 'Test User',
            email: 'test@example.com',
            password: 'password123'
        });
        otherUser = await User.create({
            name: 'Other User',
            email: 'other@example.com',
            password: 'password123'
        });

        userToken = generateToken(user._id);
        otherUserToken = generateToken(otherUser._id);

        // Create a tag
        tag = await Tag.create({ name: 'javascript' });

        // Create a question
        question = await Question.create({
            title: 'How to use Vitest?',
            description: 'I am trying to write integration tests.',
            author: user._id,
            tags: [tag._id]
        });
    });

    describe('GET /api/questions', () => {
        it('should return all questions', async () => {
            const res = await request(app).get('/api/questions');
            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);
            expect(Array.isArray(res.body.data)).toBe(true);
            expect(res.body.data.length).toBe(1);
        });

        it('should return 404 if no questions exist', async () => {
            await Question.deleteMany({});
            const res = await request(app).get('/api/questions');
            expect(res.status).toBe(404);
            expect(res.body.success).toBe(false);
        });

        it('should return questions with answerCount', async () => {
            await Answer.create({
                questionId: question._id,
                answerText: 'Sample Answer',
                author: otherUser._id
            });
            const res = await request(app).get('/api/questions');
            expect(res.status).toBe(200);
            expect(res.body.data[0].answerCount).toBe(1);
        });
    });

    describe('GET /api/questions/:id', () => {
        it('should return a question by id', async () => {
            const res = await request(app).get(`/api/questions/${question._id}`);
            expect(res.status).toBe(200);
            expect(res.body.data.title).toBe(question.title);
        });

        it('should return 404 for non-existent id', async () => {
            const fakeId = new mongoose.Types.ObjectId();
            const res = await request(app).get(`/api/questions/${fakeId}`);
            expect(res.status).toBe(404);
            expect(res.body.success).toBe(false);
        });

        it('should increment view count', async () => {
            const initialViews = question.views;
            await request(app).get(`/api/questions/${question._id}`);
            const updated = await Question.findById(question._id);
            expect(updated.views).toBe(initialViews + 1);
        });
    });

    describe('POST /api/questions', () => {
        it('should create a new question when authenticated', async () => {
            const newQuestion = {
                title: 'New Question',
                description: 'Description of the new question',
                tags: 'javascript, testing'
            };

            const res = await request(app)
                .post('/api/questions')
                .set('Authorization', `Bearer ${userToken}`)
                .send(newQuestion);

            expect(res.status).toBe(201);
            expect(res.body.data.title).toBe(newQuestion.title);
            expect(res.body.data.author.toString()).toBe(user._id.toString());
        });

        it('should return 401 when not authenticated', async () => {
            const res = await request(app)
                .post('/api/questions')
                .send({ title: 'Title', description: 'Desc', tags: 'tag' });
            expect(res.status).toBe(401);
        });

        it('should handle service errors (missing title)', async () => {
            const res = await request(app)
                .post('/api/questions')
                .set('Authorization', `Bearer ${userToken}`)
                .send({ description: 'No title' });
            expect(res.status).toBe(500); // Mongoose validation usually throws 500 if not caught specifically
        });
    });

    describe('PUT /api/questions/:id', () => {
        it('should update question when authorized (author)', async () => {
            const res = await request(app)
                .put(`/api/questions/${question._id}`)
                .set('Authorization', `Bearer ${userToken}`)
                .send({ title: 'Updated Title' });

            expect(res.status).toBe(200);
            expect(res.body.data.title).toBe('Updated Title');
        });

        it('should return 403 when updating other users question', async () => {
            const res = await request(app)
                .put(`/api/questions/${question._id}`)
                .set('Authorization', `Bearer ${otherUserToken}`)
                .send({ title: 'Malicious Update' });

            expect(res.status).toBe(403);
        });

        it('should update tags when provided', async () => {
            const res = await request(app)
                .put(`/api/questions/${question._id}`)
                .set('Authorization', `Bearer ${userToken}`)
                .send({ tags: 'node, react' });
            
            expect(res.status).toBe(200);
            expect(res.body.data.tags.length).toBe(2);
        });
    });

    describe('DELETE /api/questions/:id', () => {
        it('should delete question when authorized (author)', async () => {
            const res = await request(app)
                .delete(`/api/questions/${question._id}`)
                .set('Authorization', `Bearer ${userToken}`);

            expect(res.status).toBe(200);
            const deleted = await Question.findById(question._id);
            expect(deleted).toBeNull();
        });

        it('should return 403 when deleting other users question', async () => {
            const res = await request(app)
                .delete(`/api/questions/${question._id}`)
                .set('Authorization', `Bearer ${otherUserToken}`);

            expect(res.status).toBe(403);
        });

        it('should return 404 for non-existent question', async () => {
            const fakeId = new mongoose.Types.ObjectId();
            const res = await request(app)
                .delete(`/api/questions/${fakeId}`)
                .set('Authorization', `Bearer ${userToken}`);
            expect(res.status).toBe(404);
        });
    });

    describe('POST /api/questions/:id/upvote', () => {
        it('should upvote a question', async () => {
            const res = await request(app)
                .post(`/api/questions/${question._id}/upvote`)
                .set('Authorization', `Bearer ${otherUserToken}`);

            expect(res.status).toBe(200);
            expect(res.body.data.voteCount).toBe(1);
            expect(res.body.data.upvotes).toContain(otherUser._id.toString());
        });

        it('should not change vote if user upvotes again (no toggle)', async () => {
            // First upvote
            await request(app)
                .post(`/api/questions/${question._id}/upvote`)
                .set('Authorization', `Bearer ${otherUserToken}`);
            
            // Second upvote - voteService does not toggle, keeps the vote
            const res = await request(app)
                .post(`/api/questions/${question._id}/upvote`)
                .set('Authorization', `Bearer ${otherUserToken}`);

            expect(res.status).toBe(200);
            expect(res.body.data.voteCount).toBe(1);
        });

        it('should return 401 when not authenticated', async () => {
            const res = await request(app).post(`/api/questions/${question._id}/upvote`);
            expect(res.status).toBe(401);
        });
    });

    describe('POST /api/questions/:id/downvote', () => {
        it('should downvote a question', async () => {
            const res = await request(app)
                .post(`/api/questions/${question._id}/downvote`)
                .set('Authorization', `Bearer ${otherUserToken}`);

            expect(res.status).toBe(200);
            expect(res.body.data.voteCount).toBe(-1);
        });

        it('should return 500 for non-existent question', async () => {
            const fakeId = new mongoose.Types.ObjectId();
            const res = await request(app)
                .post(`/api/questions/${fakeId}/downvote`)
                .set('Authorization', `Bearer ${userToken}`);
            expect(res.status).toBe(500);
        });

        it('should switch from upvote to downvote', async () => {
            // Upvote first
            await request(app)
                .post(`/api/questions/${question._id}/upvote`)
                .set('Authorization', `Bearer ${otherUserToken}`);
            
            // Then downvote
            const res = await request(app)
                .post(`/api/questions/${question._id}/downvote`)
                .set('Authorization', `Bearer ${otherUserToken}`);

            expect(res.status).toBe(200);
            expect(res.body.data.voteCount).toBe(-1);
            expect(res.body.data.downvotes).toContain(otherUser._id.toString());
            expect(res.body.data.upvotes).not.toContain(otherUser._id.toString());
        });
    });

    describe('GET /api/questions/:questionId/answers', () => {
        it('should return all answers for a question', async () => {
            await Answer.create({
                questionId: question._id,
                answerText: 'This is an answer',
                author: otherUser._id
            });

            const res = await request(app).get(`/api/questions/${question._id}/answers`);
            expect(res.status).toBe(200);
            expect(res.body.data.length).toBe(1);
            expect(res.body.data[0].answerText).toBe('This is an answer');
        });

        it('should return 404 for non-existent question id', async () => {
            const fakeId = new mongoose.Types.ObjectId();
            const res = await request(app).get(`/api/questions/${fakeId}/answers`);
            expect(res.status).toBe(404);
        });

        it('should return 404 if no answers exist for valid question', async () => {
            const res = await request(app).get(`/api/questions/${question._id}/answers`);
            expect(res.status).toBe(404);
        });
    });

    describe('POST /api/questions/:questionId/answers', () => {
        it('should create an answer when authenticated', async () => {
            const res = await request(app)
                .post(`/api/questions/${question._id}/answers`)
                .set('Authorization', `Bearer ${otherUserToken}`)
                .send({ answerText: 'New competitive answer' });

            expect(res.status).toBe(201);
            expect(res.body.data.answerText).toBe('New competitive answer');
            expect(res.body.data.author.name).toBe('Other User');
        });

        it('should return 401 when not authenticated', async () => {
            const res = await request(app)
                .post(`/api/questions/${question._id}/answers`)
                .send({ answerText: 'Unauthorized' });
            expect(res.status).toBe(401);
        });

        it('should create answer even for non-existent question (no validation)', async () => {
            const fakeId = new mongoose.Types.ObjectId();
            const res = await request(app)
                .post(`/api/questions/${fakeId}/answers`)
                .set('Authorization', `Bearer ${userToken}`)
                .send({ answerText: 'Answer' });
            expect(res.status).toBe(201);
        });
    });
});