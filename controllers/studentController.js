
const User = require("../models/User");
const Attempt = require("../models/Attempt");

// Display all registered students
const getAllStudents = async (req, res) => {
  try {
    const students = await User.find({
      role: "student"
    })
      .select("-password")
      .sort({ createdAt: -1 });

    res.render("admin/students", {
      title: "Manage Students",
      students
    });

  } catch (error) {
    console.error("Get Students Error:", error);
    res.status(500).send("Unable to load students.");
  }
};


// Display individual student details and examination history
const getStudentDetails = async (req, res) => {
    try {
        const student = await User.findOne({
            _id: req.params.id,
            role: "student"
        }).select("-password");

        if (!student) {
            return res.status(404).send("Student not found.");
        }

        const attempts = await Attempt.find({
            student: student._id,
            status: "submitted"
        })
            .populate("exam", "title subject totalMarks")
            .sort({ submittedAt: -1 });

        res.render("admin/studentDetails", {
            title: "Student Details",
            student,
            attempts
        });

    } catch (error) {
        console.error("Get Student Details Error:", error);
        res.status(500).send("Unable to load student details.");
    }
};



const toggleStudentStatus = async (req, res) => {
    try {
        const { id } = req.params;

        // Validate MongoDB ID
        if (!require("mongoose").isValidObjectId(id)) {
            return res.status(400).send("Invalid student ID.");
        }

        const student = await User.findOne({
            _id: id,
            role: "student"
        });

        if (!student) {
            return res.status(404).send("Student not found.");
        }

        // Toggle account status
        student.isActive = student.isActive === false ? true : false;

        await student.save();

        return res.redirect("/admin/students");

    } catch (error) {
        console.error("Toggle Student Status Error:", error);
        res.status(500).send("Unable to update student account status.");
    }
};



module.exports = {
  getAllStudents,
  getStudentDetails,
  toggleStudentStatus,
};
