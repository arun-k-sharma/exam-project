
const User = require("../models/User");
const Exam = require("../models/Exam");
const Attempt = require("../models/Attempt");

const getAdminDashboard = async (req, res) => {
    try {

        // Fetch dashboard statistics
        const [
            totalStudents,
            activeStudents,
            deactivatedStudents,
            totalExams,
            publishedExams,
            draftExams,
            completedAttempts,
            averageResult,
            recentAttempts
        ] = await Promise.all([

            // Student statistics
            User.countDocuments({ role: "student" }),

            User.countDocuments({
                role: "student",
                isActive: { $ne: false }
            }),

            User.countDocuments({
                role: "student",
                isActive: false
            }),

            // Examination statistics
            Exam.countDocuments(),

            Exam.countDocuments({ status: "published" }),

            Exam.countDocuments({ status: "draft" }),

            // Completed examinations
            Attempt.countDocuments({ status: "submitted" }),

            // Average percentage
            Attempt.aggregate([
                { $match: { status: "submitted" } },
                {
                    $group: {
                        _id: null,
                        averagePercentage: {
                            $avg: {
                                $multiply: [
                                    {
                                        $divide: [
                                            "$score",
                                            "$totalMarks"
                                        ]
                                    },
                                    100
                                ]
                            }
                        }
                    }
                }
            ]),

            // Five recent submissions
            Attempt.find({ status: "submitted" })
                .populate("student", "name email rollNumber")
                .populate("exam", "title subject")
                .sort({ submittedAt: -1 })
                .limit(5)
        ]);

        const averageScore = averageResult.length > 0
            ? Number(averageResult[0].averagePercentage.toFixed(2))
            : 0;

        res.render("admin/dashboard", {
            title: "Admin Dashboard",
            user: req.session.user,

            stats: {
                totalStudents,
                activeStudents,
                deactivatedStudents,
                totalExams,
                publishedExams,
                draftExams,
                completedAttempts,
                averageScore
            },

            recentAttempts
        });

    } catch (error) {

        console.error("Admin Dashboard Error:", error);

        return res.status(500).send(
            "Unable to load admin dashboard."
        );
    }
};

module.exports = {
    getAdminDashboard
};
