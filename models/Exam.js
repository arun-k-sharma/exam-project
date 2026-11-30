
const mongoose = require("mongoose");

// MCQ Question Schema
const questionSchema = new mongoose.Schema({
    questionText: {
        type: String,
        required: true,
        trim: true
    },

    options: {
        type: [String],
        required: true,
        validate: {
            validator: function (options) {
                return options.length === 4 &&
                    options.every(option => option.trim().length > 0);
            },
            message: "Every question must have exactly 4 non-empty options."
        }
    },

    correctAnswer: {
        type: Number,
        required: true,
        min: 0,
        max: 3
    },

    marks: {
        type: Number,
        required: true,
        min: 1,
        default: 1
    }
});

// Main Exam Schema
const examSchema = new mongoose.Schema({

    title: {
        type: String,
        required: true,
        trim: true
    },

    subject: {
        type: String,
        required: true,
        trim: true
    },

    description: {
        type: String,
        trim: true,
        default: ""
    },

    duration: {
        type: Number,
        required: true,
        min: 1
    },

    totalMarks: {
        type: Number,
        required: true,
        min: 1
    },

    questions: {
        type: [questionSchema],
        validate: {
            validator: questions => questions.length > 0,
            message: "An exam must contain at least one question."
        }
    },

    status: {
        type: String,
        enum: ["draft", "published"],
        default: "draft"
    },

    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },

    publishedAt: {
        type: Date,
        default: null
    }

}, {
    timestamps: true
});

const Exam = mongoose.model("Exam", examSchema);

module.exports = Exam;
