
import express from 'express';
import cors from 'cors';
import 'dotenv/config';
import {ObjectId, MongoClient, ServerApiVersion } from 'mongodb';
import { readFileSync } from 'node:fs';

import { initializeApp, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

// Firebase Admin Setup
const serviceAccount = JSON.parse(
  readFileSync(new URL('./Admin.json', import.meta.url))
);

initializeApp({
  credential: cert(serviceAccount)
});

const app = express();

app.use(cors());
app.use(express.json());

const uri = process.env.uri;
const port = process.env.PORT || 3000;

const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});

// Verify Firebase Token
const verifyFirebaseToken = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader?.startsWith('Bearer ')) {
      return res.status(401).send({
        message: 'Unauthorized'
      });
    }

    const token = authHeader.split(' ')[1];

    const decodedUser = await getAuth().verifyIdToken(token);

    req.user = decodedUser;

    next();

  } catch (error) {
    return res.status(401).send({
      message: 'Invalid or expired token'
    });
  }
};

async function run() {
  try {
    await client.connect();

    await client.db('admin').command({ ping: 1 });

    console.log('connected to mongoDb');

    const db = client.db('reachEduDb');

    const tracksCollection = db.collection('tracks');
    const studentsCollection = db.collection('students');
    const coursesCollection = db.collection('courses');

    // Verify Teacher Role
    const verifyTeacher = async (req, res, next) => {
      try {
        const email = req.user.email;

        const student = await studentsCollection.findOne({ email });

        if (!student || student.role !== 'teacher') {
          return res.status(403).send({
            message: 'Access denied. Teachers only.'
          });
        }

        req.dbUser = student;

        next();

      } catch (error) {
        res.status(500).send({
          message: 'Server error'
        });
      }
    };

    // ---------------- POST FUNCTIONS ----------------

 
    // search specific Course 
    // search specific Course 
    // search specific Course 


   // ---------------- GET FUNCTIONS ----------------
   app.post('/courses/by-ids', verifyFirebaseToken, async (req, res) => {
  try {
    const { ids } = req.body;

    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(200).json([]);
    }

    const validObjectIds = ids
      .filter((id) => ObjectId.isValid(id))
      .map((id) => new ObjectId(id));

    if (validObjectIds.length === 0) {
      return res.status(200).json([]);
    }

    const courses = await coursesCollection
      .find({ _id: { $in: validObjectIds } })
      .toArray();

    res.status(200).json(courses);
  } catch (error) {
    console.error('Error fetching courses by IDs:', error);
    res.status(500).send({ message: 'Failed to fetch courses' });
  }
});

 app.get('/getuser/:email', verifyFirebaseToken, async (req, res) => {
    try {
        const { email } = req.params;

        if (req.user.email !== email) {
            return res.status(403).send({
                message: 'You can only access your own account'
            });
        }

        const result = await studentsCollection.findOne({ email });

        if (!result) {
            return res.status(404).json({
                message: 'User not found'
            });
        }

        res.send(result);

    } catch (error) {
        res.status(500).send({
            message: 'Server error'
        });
    }
});

    // ---------------- PUT FUNCTIONS ----------------


app.get('/study/:id', verifyFirebaseToken, async (req, res) => {
    try {
        const { id } = req.params;
        const email = req.user.email;

        if (!ObjectId.isValid(id)) {
            return res.status(400).send({
                message: 'Invalid course ID'
            });
        }

        const student = await studentsCollection.findOne({
            email,
            boughtCourses: new ObjectId(id)
        });

        if (!student) {
            return res.status(403).send({
                message: 'You have not purchased this course.'
            });
        }

        const course = await coursesCollection.findOne({
            _id: new ObjectId(id)
        });

        if (!course) {
            return res.status(404).send({
                message: 'Course not found.'
            });
        }

        res.send(course);

    } catch (error) {
        console.log(error);

        res.status(500).send({
            message: 'Failed to load course.'
        });
    }
});

  
app.get('/courses/:id', async (req, res) => {
  try {
    const { id } = req.params;

    if (!ObjectId.isValid(id)) {
      return res.status(400).send({ message: 'Invalid course ID' });
    }

    const course = await coursesCollection.findOne(
      { _id: new ObjectId(id) },
      { projection: { document: 0 } }
    );

    if (!course) {
      return res.status(404).send({ message: 'Course not found' });
    }

    res.status(200).json(course);
  } catch (error) {
    console.error('Error fetching course by ID:', error);
    res.status(500).send({ message: 'Failed to fetch course' });
  }
});


    
 app.get('/courses', async (req, res) => {
  try {
    const filter = {};
    if (req.query.status) {
      filter.status = req.query.status;
    }

    const coursesData = await coursesCollection
      .find(filter, { projection: { document: 0 } })
      .toArray();

    res.status(200).json(coursesData);
  } catch (error) {
    console.error('Error fetching courses:', error);
    res.status(500).json({ message: 'Failed to fetch courses' });
  }
});
                           // ----- POST / CREATE ///
   app.post('/getcourse/:id', verifyFirebaseToken, async (req, res) => {
    try {
        const { id } = req.params;
        const email = req.user.email;

        if (!ObjectId.isValid(id)) {
            return res.status(400).send({
                message: 'Invalid course ID'
            });
        }

        // Check whether the course exists
        const course = await coursesCollection.findOne({
            _id: new ObjectId(id)
        });

        if (!course) {
            return res.status(404).send({
                message: 'Course not found'
            });
        }

        // Add the course ID to the student's boughtCourses array
        const result = await studentsCollection.updateOne(
            { email },
            {
                $addToSet: {
                    boughtCourses: new ObjectId(id)
                }
            }
        );

        if (result.matchedCount === 0) {
            return res.status(404).send({
                message: 'Student account not found'
            });
        }

        res.status(200).send({
            message: 'Course added successfully',
            boughtCoursesUpdated: result.modifiedCount > 0
        });

    } catch (error) {
        console.error('Error adding purchased course:', error);

        res.status(500).send({
            message: 'Failed to add course'
        });
    }
});



    // Teacher Application - Does NOT immediately grant teacher role
    app.put(
      '/upgrade/:email',
      verifyFirebaseToken,
      async (req, res) => {
        try {
          const email = decodeURIComponent(req.params.email);

          if (req.user.email !== email) {
            return res.status(403).send({
              message: 'You can only apply using your own account'
            });
          }

          const { phone, qualification } = req.body;

          if (!phone || !qualification) {
            return res.status(400).send({
              message: 'Phone number and education qualification are required'
            });
          }

          const result = await studentsCollection.updateOne(
            { email },
            {
              $set: {
                teacherApplication: {
                  status: 'pending',
                  phone,
                  qualification,
                  submittedAt: new Date()
                }
              }
            }
          );

          if (result.matchedCount === 0) {
            return res.status(404).send({
              message: 'User not found'
            });
          }

          res.send({
            message: 'Teacher application submitted successfully'
          });

        } catch (error) {
          res.status(500).send({
            message: 'Failed to submit application',
            error: error.message
          });
        }
      }
    );
   app.post('/students', async (req, res) => {
      try {
        const studentData = {
          ...req.body,
          role: 'student'
        };

        const result = await studentsCollection.updateOne(
          { email: studentData.email },
          { $setOnInsert: studentData },
          { upsert: true }
        );

        res.send(result);

      } catch (error) {
        res.status(500).send({ message: error.message });
      }
    });
app.post(
    '/courses',
    verifyFirebaseToken,
    verifyTeacher,
    async (req, res) => {
        try {
            const {
                title,
                document,
                description,
                category,
                price
            } = req.body;

            if (
                !title?.trim() ||
                !description?.trim() ||
                !category?.trim() ||
                !Array.isArray(document) ||
                document.length === 0 ||
                price == null ||
                !Number.isFinite(Number(price)) ||
                Number(price) < 0
            ) {
                return res.status(400).send({
                    message: 'Invalid or missing course information'
                });
            }

            const courseData = {
                title,
                document,
                description,
                category,

                price: Number(price),
                currency: 'BDT',

                authorEmail: req.user.email,

                status: 'draft',
                createdAt: new Date()
            };

            const result = await coursesCollection.insertOne(courseData);

            res.status(201).send({
                message: 'Course created successfully',
                insertedId: result.insertedId
            });

        } catch (error) {
            console.log(error);

            res.status(500).send({
                message: 'Failed to create course'
            });
        }
    }
);


  
    // ---------------- DELETE FUNCTIONS ----------------

    // Add delete endpoints here when needed.

  } catch (err) {
    console.log('mongodb error:', err);
  }
}

app.get('/', (req, res) => {
  res.send('ReachEdu Is Running');
});

run().then(() => {
  app.listen(port, () => {
    console.log(`server running on port ${port}`);
  });
});
