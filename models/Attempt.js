
const mongoose = require("mongoose");

const answerSchema = new mongoose.Schema({
    questionId: {
        type: mongoose.Schema.Types.ObjectId,
        required: true
    },

    selectedAnswer: {
        type: Number,
        min: 0,
        max: 3,
        default: null
    }
});

const attemptSchema = new mongoose.Schema({

    student: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },

    exam: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Exam",
        required: true
    },

    answers: [answerSchema],

    score: {
        type: Number,
        default: 0
    },

    totalMarks: {
        type: Number,
        required: true
    },

    status: {
        type: String,
        enum: ["in-progress", "submitted"],
        default: "in-progress"
    },

    startedAt: {
        type: Date,
        default: Date.now
    },

    expiresAt: {
        type: Date,
        required: true
    },

    submittedAt: {
        type: Date,
        default: null
    }

}, { timestamps: true });

const Attempt = mongoose.model("Attempt", attemptSchema);

module.exports = Attempt;
