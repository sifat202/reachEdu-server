
import express from 'express';
import cors from 'cors';
import 'dotenv/config';
import { MongoClient, ServerApiVersion } from 'mongodb';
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

async function run() {
  try {
    await client.connect();
    await client.db('admin').command({ ping: 1 });
    console.log('connected to mongoDb');

    const db = client.db('reachEduDb');
    const tracksCollection = db.collection('tracks');
    const studentsCollection =db.collection('students')

    // -----Functions To POST
     app.post('/meow/:word', async (req, res) => {
  const { word } = req.params;
  const result = await tracksCollection.insertOne({ word });
  res.send(result);
});

app.post('/students',async(req,res)=>{
  const studentData = req.body;
  const result = await studentsCollection.updateOne(
    {email:studentData.email},
    {$setOnInsert:studentData},
    {upsert:true}
  );
  res.send(result)
});
app.get('/getuser/:email', async(req,res)=>{
  try{
  const {email} = req.params;

    const result =await studentsCollection.findOne(
    {email}
  )
   if(!result){
return res.status(404).json({ message: 'User not found' });
  };
  res.send(result)
  }
 
  catch(error){
    res.status(500).send({ message: 'Server error', error: error.message });
  }
  


});
app.put('/upgrade/:email', async (req, res) => {
  try {
    const email = decodeURIComponent(req.params.email);
    const { phone, qualification } = req.body;

    if (!phone || !qualification) {
      return res
        .status(400)
        .json({ message: 'Phone number and education qualification are required' });
    }

    const result = await studentsCollection.findOneAndUpdate(
      { email },
      {
        $set: {
          role: 'teacher',
          phone,
          qualification,
        },
      },
      { returnDocument: 'after' }
    );

    if (!result) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.send(result);
  } catch (error) {
    res.status(500).send({ message: 'Failed to upgrade role', error: error.message });
  }
});
// 

    //---------------------------------------\\

    // -----Functions To Edit



    //---------------------------------------\\

     // -----Functions To delete



    //---------------------------------------\\



   
  } catch (err) {
    console.log('mongodb error:', err);
  }
}

run();

app.get('/', (req, res) => {
  res.send('ReachEdu Is Running');
});

app.listen(port, () => {
  console.log(`server running on http://localhost:3000`);
});