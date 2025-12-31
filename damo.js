// //===================== dependencies import ====================//
// const express = require("express");
// const cors = require("cors");
// const dotenv = require("dotenv");
// const admin = require("firebase-admin");
// const { MongoClient, ServerApiVersion, ObjectId } = require("mongodb");
// dotenv.config();
// //===================== express app setup ====================//
// const app = express();
// const port = process.env.PORT || 3000;
// //===================== middleware ====================//
// app.use(cors());
// app.use(express.json());
// //===================== firebase admin setup ====================//
// const serviceAccount = require("./firebase-Admin-Key.json");
// admin.initializeApp({
//   credential: admin.credential.cert(serviceAccount),
// });

// //===================== MongoDB connection string ====================//
// const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@cluster0.sldyvva.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0`;

// const client = new MongoClient(uri, {
//   serverApi: {
//     version: ServerApiVersion.v1,
//     strict: true,
//     deprecationErrors: true,
//   },
// });
// //===================== main run function ====================//
// async function run() {
//   try {
//     await client.connect();
//     //================= DB collections =================//
//     const db = client.db("Pothik_DB");
//     const usersCollection = db.collection("users");
//     const productsCollection = db.collection("products");
//     const sellersCollection = db.collection("sellers");
//     const ridersCollection = db.collection("riders");
//     const cartsCollection = db.collection("carts");
//     const ordersCollection = db.collection("orders");
//     const addressCollection = db.collection("address");
//     const notificationsCollection = db.collection("notifications");
//     // =================== custom middleware start ====================//
//     //=================== veriyFBToken =========================//
//     // 🔹 Firebase token verify middleware
//     const verifyFBToken = async (req, res, next) => {
//       try {
//         const authHeader = req.headers.authorization;
//         // 1️⃣ Token check
//         if (!authHeader || !authHeader.startsWith("Bearer ")) {
//           return res
//             .status(401)
//             .send({ success: false, message: "Unauthorized: Token missing" });
//         }
//         const token = authHeader.split(" ")[1];
//         const decoded = await admin.auth().verifyIdToken(token);
//         req.decoded = decoded;
//         next();
//       } catch (error) {
//         console.error("Token verification error:", error.message);
//         if (error.code === "auth/argument-error") {
//           return res
//             .status(400)
//             .send({ success: false, message: "Bad token format" });
//         }
//         res.status(403).send({ success: false });
//       }
//     };
//     // 🔹 Verify admin middleware
//     const verifyAdmin = async (req, res, next) => {
//       const email = req?.decoded?.email;
//       const query = { email };
//       const user = await usersCollection.findOne(query);
//       if (!user || user?.role !== "admin") {
//         return res
//           .status(403)
//           .send({ message: "Forbidden: Admin access only" });
//       }
//       next();
//     };

//     // =================== custom middleware end ====================//
//     //==================== users apis ===========================//
//     // 🔹 Create user
//     app.post("/users", async (req, res) => {
//       try {
//         const email = req?.body?.email;
//         const userExist = await usersCollection.findOne({ email });
//         if (userExist) {
//           return res.status(200).send({
//             message: "User already exists...",
//             success: false,
//           });
//         }
//         const user = req.body;
//         const result = await usersCollection.insertOne(user);
//         return res.status(201).send({
//           success: true,
//           message: "New user created successfully",
//           insertedId: result.insertedId,
//         });
//       } catch (error) {
//         res.status(500).json({
//           success: false,
//           message: "Server error",
//           error: error.message,
//         });
//       }
//     });
//     // GET user role by email
//     app.get("/users/role/:email", verifyFBToken, async (req, res) => {
//       const email = req.params.email;
//       try {
//         const user = await usersCollection.findOne({ email });
//         if (!user) {
//           return res.status(404).send({ message: "User not found" });
//         }
//         res.send({ role: user?.role || "user" });
//       } catch (error) {
//         res.status(500).send({ message: "Server error" });
//       }
//     });
//     app.get("/users/search", verifyFBToken, verifyAdmin, async (req, res) => {
//       const emailQuery = req.query.email;
//       if (!emailQuery) {
//         return res.status(400).send({ message: "Missing email query" });
//       }
//       const regex = new RegExp(emailQuery, "i");
//       try {
//         const user = await usersCollection
//           .find({ email: { $regex: regex } })
//           .limit(10)
//           .toArray();
//         res.send(user);
//       } catch (error) {
//         res.status(500).send({ message: "Error Searcing User" });
//       }
//     });
//     app.patch(
//       "/users/role/:id",
//       verifyFBToken,
//       verifyAdmin,
//       async (req, res) => {
//         const { id } = req.params;
//         const { role } = req.body;
//         if (!["admin", "user"].includes(role)) {
//           return res.status(400).send({ message: "Invalide Role" });
//         }
//         try {
//           const result = await usersCollection.updateOne(
//             { _id: new ObjectId(id) },
//             { $set: { role } }
//           );
//           res.send({ message: `User role update to ${role}`, result });
//         } catch (error) {
//           res.status(500).send({ message: "Failed to Update user" });
//         }
//       }
//     );

//     //==================== products apis ========================//
//     app.post("/products", verifyFBToken, async (req, res) => {
//       try {
//         const newProduct = req.body;
//         const result = await productsCollection.insertOne(newProduct);
//         res.status(201).send(result);
//       } catch (error) {
//         res.status(500).send({ message: "Faield to creat product" });
//       }
//     });
//     app.get("/products", async (req, res) => {
//       try {
//         const products = await productsCollection.find().toArray();
//         res.status(200).send(products);
//       } catch (error) {
//         res.status(500).send({ message: "products not found" });
//       }
//     });
//     app.get("/products/:id", async (req, res) => {
//       const id = req.params.id;
//       const query = { _id: new ObjectId(id) };
//       const product = await productsCollection.findOne(query);
//       res.send(product);
//     });
//     app.delete("/products/:id", async (req, res) => {
//       try {
//         const id = req.params.id;
//         const query = { _id: new ObjectId(id) };
//         const result = await productsCollection.deleteOne(query);
//         res.send(result);
//       } catch (error) {
//         res.status(500).send({ message: "Failed to delete Products" });
//       }
//     });
//     //==================== my cary apis ==============================//
//     app.post("/carts", async (req, res) => {
//       const newCartItem = req.body;
//       if (!newCartItem) {
//         return res.status(400).send({ message: "Cart item is missing" });
//       }
//       try {
//         const result = await cartsCollection.insertOne(newCartItem);
//         console.log("Insert result:", result);
//         res.status(201).send(result);
//       } catch (error) {
//         console.error("Insert failed:", error);
//         res.status(500).send({ error: "Failed to add to cart" });
//       }
//     });
//     app.get("/carts/:email", verifyFBToken, async (req, res) => {
//       const UserEmail = req?.params?.email;
//       if (!UserEmail) {
//         return res.status(400).send({ message: "User email is required" });
//       }
//       const cartItems = await cartsCollection.find({ UserEmail }).toArray();
//       console.log(cartItems);
//       res.send(cartItems);
//     });
//     app.patch("/carts/:id", async (req, res) => {
//       const id = req.params.id;
//       const { quantity } = req.body;
//       const result = await cartsCollection.updateOne(
//         { _id: new ObjectId(id) },
//         { $set: { quantity } }
//       );
//       res.send(result);
//     });
//     app.delete("/carts/:id", async (req, res) => {
//       const id = req.params.id;
//       try {
//         const result = await cartsCollection.deleteOne({
//           _id: new ObjectId(id),
//         });
//         res.send(result);
//       } catch (error) {
//         res.status(500).send({ error: "Failed to remove item" });
//       }
//     });
//     // DELETE /carts/clear/:email
//     app.delete("/carts/clear/:email", async (req, res) => {
//       const email = req.params.email;
//       const result = await cartsCollection.deleteMany({ UserEmail: email });
//       res.send(result);
//     });
//     //======================== orders ==============================//
//     app.post("/orders", async (req, res) => {
//       const order = req.body;
//       const result = await ordersCollection.insertOne(order);
//       const sellers = [...new Set(order.items.map((i) => i.sellerEmail))];
//       for (const sellerEmail of sellers) {
//         await notificationsCollection.insertOne({
//           sellerEmail,
//           order,
//           message:
//             order.orderConfirmMsg ||
//             `You have a new order from ${order.buyerName}`,
//           date: new Date(),
//           status: "unread",
//         });
//       }
//       res.send(result);
//     });
//     // Get orders by buyer email
//     app.get("/orders/:email", async (req, res) => {
//       const email = req.params.email;
//       const orders = await ordersCollection
//         .find({ buyerEmail: email })
//         .toArray();
//       res.send(orders);
//     });
//     app.get("/notifications/:email", async (req, res) => {
//       const email = req.params.email;
//       const result = await notificationsCollection
//         .find({ sellerEmail: email })
//         .sort({ date: -1 })
//         .toArray();
//       res.send(result);
//     });
//     app.patch("/orders/cancel/:id", async (req, res) => {
//       try {
//         const id = req.params.id;
//         if (!ObjectId.isValid(id)) {
//           return res.status(400).send({ message: "Invalid order ID" });
//         }

//         const orderCancelMsg = req.body?.orderCancelMsg;
//         const filter = { _id: new ObjectId(id) };

//         const updateDoc = {
//           $set: {
//             orderStatus: "Cancelled",
//             cancelledAt: new Date(),
//           },
//         };

//         const result = await ordersCollection.updateOne(filter, updateDoc);
//         const order = await ordersCollection.findOne(filter);

//         if (order?.items?.length) {
//           const sellers = [...new Set(order.items.map((i) => i.sellerEmail))];
//           for (const sellerEmail of sellers) {
//             await notificationsCollection.insertOne({
//               sellerEmail,
//               message:
//                 orderCancelMsg ||
//                 `Order ${order.trackingId} was cancelled by ${order.buyerEmail}`,
//               type: "order_cancelled",
//               createdAt: new Date(),
//               read: false,
//             });
//           }
//         }

//         res.send(result);
//       } catch (error) {
//         console.error("Cancel order error:", error); // 🔹 এখানে console এ error দেখাবে
//         res.status(500).send({ message: "Server error", error: error.message });
//       }
//     });
//     //======================= user address collection ================//
//     app.get("/address/:email", async (req, res) => {
//       const email = req.params.email;
//       const result = await addressCollection
//         .find({ buyerEmail: email })
//         .toArray();
//       res.send(result);
//     });
//     app.post("/address", async (req, res) => {
//       const address = req.body;
//       const result = await addressCollection.insertOne(address);
//       res.send(result);
//     });
//     app.delete("/address/:id", async (req, res) => {
//       const id = req.params.id;
//       const result = await addressCollection.deleteOne({
//         _id: new ObjectId(id),
//       });
//       res.send(result);
//     });
//     app.patch("/address/default/:email", async (req, res) => {
//       const { id } = req.body;
//       const email = req.params.email;
//       await addressCollection.updateMany(
//         { buyerEmail: email },
//         { $set: { isDefault: false } }
//       );
//       const result = await addressCollection.updateOne(
//         { _id: new ObjectId(id) },
//         { $set: { isDefault: true } }
//       );
//       res.send(result);
//     });

//     //==================== seller application ========================//
//     app.post("/sellers", verifyFBToken, async (req, res) => {
//       try {
//         const newSeller = req.body;
//         newSeller.status = "pending";
//         newSeller.created_at = new Date().toISOString();
//         const result = await sellersCollection.insertOne(newSeller);
//         res.status(201).send(result);
//       } catch (error) {
//         res.status(500).send({ message: "Faield to creat seller" });
//       }
//     });
//     app.get(
//       "/sellers/pending-sellers",
//       verifyFBToken,
//       verifyAdmin,
//       async (req, res) => {
//         try {
//           const pendingSellers = await sellersCollection
//             .find({ status: "pending" })
//             .sort({ created_at: -1 })
//             .toArray();
//           res.send(pendingSellers);
//         } catch (error) {
//           console.error("Error fetching pending Sellers:", error);
//           res.status(500).send({ message: "Failed to fetch pending Sellers" });
//         }
//       }
//     );
//     app.get(
//       "/sellers/active-sellers",
//       verifyFBToken,
//       verifyAdmin,
//       async (req, res) => {
//         const result = await sellersCollection
//           .find({ status: { $in: ["active", "inActive"] } })
//           .toArray();
//         res.send(result);
//       }
//     );
//     app.patch("/sellers/:id/status", async (req, res) => {
//       try {
//         const id = req.params.id;
//         const { status, email } = req.body;
//         if (!status) {
//           return res.status(400).send({
//             success: false,
//             message: "Status field is required",
//           });
//         }
//         const query = { _id: new ObjectId(id) };
//         if (status === "rejected") {
//           const deleteResult = await sellersCollection.deleteOne(query);
//           if (deleteResult.deletedCount === 0) {
//             return res.status(404).send({
//               success: false,
//               message: "Seller not found or already deleted",
//             });
//           }
//           return res.status(200).send({
//             success: true,
//             message: "Seller rejected and deleted successfully",
//           });
//         }
//         const updateDoc = {
//           $set: { status, updated_at: new Date().toISOString() },
//         };
//         if (status === "active") {
//           const userQuery = { email };
//           const userUpdatedDoc = {
//             $set: {
//               role: "seller",
//             },
//           };
//           const userRole = await usersCollection.updateOne(
//             userQuery,
//             userUpdatedDoc
//           );
//           res.send(userRole);
//         }

//         const result = await sellersCollection.updateOne(query, updateDoc);
//         if (result.modifiedCount === 0) {
//           return res.status(404).send({
//             success: false,
//             message: "Seller not found or status unchanged",
//           });
//         }
//         res.status(200).send(result);
//       } catch (error) {
//         console.error("Error updating seller status:", error);
//         res.status(500).send({
//           success: false,
//           message: "Failed to update seller status",
//           error: error.message,
//         });
//       }
//     });
//     app.get("/sellers/:email", async (req, res) => {
//       const email = req.params.email;
//       const seller = await sellersCollection.findOne({ email });
//       res.send(seller);
//     });
//     //===================== Riders apis =========================//
//     app.post("/riders", verifyFBToken, async (req, res) => {
//       try {
//         const newRiders = req.body;
//         newRiders.status = "pending";
//         newRiders.created_at = new Date().toISOString();
//         const result = await ridersCollection.insertOne(newRiders);
//         res.status(201).send(result);
//       } catch (error) {
//         res.status(500).send({ message: "Faield to creat riders" });
//       }
//     });
//     app.get(
//       "/riders/pending-riders",
//       verifyFBToken,
//       verifyAdmin,
//       async (req, res) => {
//         try {
//           const riders = await ridersCollection
//             .find({ status: "pending" })
//             .sort({ created_at: -1 })
//             .toArray();
//           res.status(200).send(riders);
//         } catch (error) {
//           console.error(error);
//           res.status(500).send({ message: "Riders not found" });
//         }
//       }
//     );
//     //
//     app.get(
//       "/riders/active-riders",
//       verifyFBToken,
//       verifyAdmin,
//       async (req, res) => {
//         const result = await ridersCollection
//           .find({ status: { $in: ["active", "inActive"] } })
//           .toArray();
//         res.send(result);
//       }
//     );
//     app.patch("/riders/:id/status", async (req, res) => {
//       try {
//         const id = req.params.id;
//         const { status, email } = req.body;
//         if (!status) {
//           return res.status(400).send({
//             success: false,
//             message: "Status field is required",
//           });
//         }
//         const query = { _id: new ObjectId(id) };
//         if (status === "rejected") {
//           const deleteResult = await ridersCollection.deleteOne(query);
//           if (deleteResult.deletedCount === 0) {
//             return res.status(404).send({
//               success: false,
//               message: "Seller not found or already deleted",
//             });
//           }
//           return res.status(200).send({
//             success: true,
//             message: "Seller rejected and deleted successfully",
//           });
//         }
//         const updateDoc = {
//           $set: { status, updated_at: new Date().toISOString() },
//         };
//         if (status === "active") {
//           const userQuery = { email };
//           const userUpdatedDoc = {
//             $set: {
//               role: "rider",
//             },
//           };
//           const userRole = await usersCollection.updateOne(
//             userQuery,
//             userUpdatedDoc
//           );
//           res.send(userRole);
//         }
//         const result = await ridersCollection.updateOne(query, updateDoc);
//         if (result.modifiedCount === 0) {
//           return res.status(404).send({
//             success: false,
//             message: "Riders not found or status unchanged",
//           });
//         }
//         res.status(200).send(result);
//       } catch (error) {
//         console.error("Error updating rider status:", error);
//         res.status(500).send({
//           success: false,
//           message: "Failed to update rider status",
//           error: error.message,
//         });
//       }
//     });

//     //================= MongoDB connection test =================//
//     await client.db("admin").command({ ping: 1 });
//     console.log(
//       "Pinged your deployment. You successfully connected to MongoDB!"
//     );
//   } finally {
//     // Ensures that the client will close when you finish/error
//     // await client.close();
//   }
// }
// run().catch(console.dir);
// //========================= simple root route ========================//
// app.get("/", (req, res) => {
//   res.send("Pothik server is running");
// });
// //================= Start server =================//
// app.listen(port, () => {
//   console.log(`Pothik server is listening on port: ${port}`);
// });



// website a role base component
// 1.admin:
// === statistic page
// === manage user page
// === active selllers
// === and user using pages
// 2.seller:
// === statistic page
// === add product page
// === dinamic shop page :user admin seller sobai dakta parba
// 3.user:
// === statistic page
// === my cart page
// === my favorite page
// === order history page
// === track order page