const { MongoClient } = require('mongodb');

const uri = "mongodb+srv://satwiksingarapu86_db_user:satwik961@clusterss.krglzlc.mongodb.net/smart_library?retryWrites=true&w=majority&appName=ClusterSS";

async function run() {
  const client = new MongoClient(uri);
  try {
    console.log("Connecting...");
    await client.connect();
    console.log("Connected successfully!");
    const db = client.db("smart_library");
    const result = await db.collection("users").findOne({});
    console.log("Pinged users collection, got:", result);
  } catch (e) {
    console.error("Error connecting or querying:", e);
  } finally {
    await client.close();
  }
}

run();
