//===================== dependencies import ====================//
const express = require("express");
const nodemailer = require("nodemailer");
const cors = require("cors");
const dotenv = require("dotenv");
const admin = require("firebase-admin");
const { MongoClient, ServerApiVersion, ObjectId } = require("mongodb");
dotenv.config();
//===================== express app setup ====================//
const app = express();
const port = process.env.PORT || 3000;
//===================== middleware ====================//
app.use(
  cors({
    origin: [
      "http://localhost:5173","https://pothik-c0c3a.web.app","https://pothik-server.vercel.app/",
    ],
    credentials: true,
  })
);
app.use(express.json());
//===================== firebase admin setup ====================//
const decodedKey = Buffer.from(process.env.FB_SERVICE_KEY, "base64").toString(
  "utf8"
);
const serviceAccount = JSON.parse(decodedKey);
admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
});

//===================== MongoDB connection string ====================//
const uri = `mongodb+srv://${process?.env?.DB_USER}:${process?.env?.DB_PASS}@cluster0.sldyvva.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0`;
const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});
//===================== main run function ====================//
async function run() {
  try {
    // await client.connect();
    //================= DB collections =================//
    const db = client.db("Pothik_DB");
    const usersCollection = db.collection("users");
    const productsCollection = db.collection("products");
    const cartsCollection = db.collection("carts");
    const ordersCollection = db.collection("orders");
    const reviewsCollection = db.collection("reviews");
    //=================== custom middleware ===================//
    // 🔹 Firebase token verify middleware
    const verifyFBToken = async (req, res, next) => {
      try {
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith("Bearer ")) {
          return res.status(401).send({ message: "Unauthorized" });
        }

        const token = authHeader.split(" ")[1];
        const decoded = await admin.auth().verifyIdToken(token);

        req.decoded = decoded;
        next();
      } catch (error) {
        console.error("TOKEN ERROR:", error);
        return res.status(401).send({ message: "Unauthorized" });
      }
    };
    // verifi admin
    const verifyAdmin = async (req, res, next) => {
      try {
        const email = req?.decoded?.email;
        const query = { email };
        const user = await usersCollection.findOne(query);
        if (!user || user?.role !== "admin") {
          return res
            .status(403)
            .send({ message: "Forbidden: Admin access only" });
        }
        next();
      } catch (error) {
        console.error("Admin verify error:", error);
        res.status(500).send({ message: "Server error during admin check" });
      }
    };
    // verifi seller
    const verifySeller = async (req, res, next) => {
      try {
        const email = req?.decoded?.email;
        const query = { email };
        const user = await usersCollection.findOne(query);
        if (!user || user?.role !== "seller") {
          return res
            .status(403)
            .send({ message: "Forbidden: Seller access only" });
        }
        next();
      } catch (error) {
        console.error("Seller verify error:", error);
        res.status(500).send({ message: "Server error during seller check" });
      }
    };
    // =================== SEND EMAIL ==========================//
    app.post("/contact", async (req, res) => {
      const { name, email, message } = req.body;
      if (!name || !email || !message) {
        return res
          .status(400)
          .send({ success: false, message: "All fields required" });
      }
      try {
        const transporter = nodemailer.createTransport({
          service: "gmail",
          auth: {
            user: process.env.EMAIL_USER,
            pass: process.env.EMAIL_PASS,
          },
        });
        const mailOptions = {
          from: email,
          to: process.env.EMAIL_USER,
          subject: `New Contact Message from ${name}`,
          html: `
        <h3>Contact Details</h3>
        <p><strong>Name:</strong> ${name}</p>
        <p><strong>Email:</strong> ${email}</p>
        <p><strong>Message:</strong> ${message}</p>
      `,
        };
        await transporter.sendMail(mailOptions);
        res.send({ success: true, message: "Message sent successfully" });
      } catch (error) {
        console.error(error);
        res
          .status(500)
          .send({ success: false, message: "Failed to send message" });
      }
    });
    //==================== USERS API ===========================//
    // 🔹 Create user
    app.post("/users", async (req, res) => {
      try {
        const { email, role = "user", status = "verified" } = req.body;

        const existingUser = await usersCollection.findOne({ email });

        if (existingUser) {
          await usersCollection.updateOne(
            { email },
            { $set: { lastLogin: new Date() } }
          );
          return res.send({ success: true, message: "User exists" });
        }
        const newUser = {
          email,
          role,
          status,
          createdAt: new Date(),
          lastLogin: new Date(),
        };
        const result = await usersCollection.insertOne(newUser);
        res.send({ success: true, insertedId: result.insertedId });
      } catch (error) {
        res.status(500).send({ success: false, message: error.message });
      }
    });
    // update date in last login
    app.patch("/users/last-login", async (req, res) => {
      const { email } = req.body;
      if (!email) {
        return res.status(400).send({ message: "Email required" });
      }
      await usersCollection.updateOne(
        { email },
        {
          $set: {
            lastLogin: new Date(),
          },
        }
      );
      res.send({ success: true });
    });
    // get all user
    app.get("/users", verifyFBToken, verifyAdmin, async (req, res) => {
      try {
        const search = req.query.search || "";
        let query = {};
        if (search) {
          query.email = { $regex: search, $options: "i" };
        }
        let usersQuery = usersCollection.find(query);
        if (!search) {
          usersQuery = usersQuery.limit(20);
        }
        const users = await usersQuery.toArray();
        res.send(users);
      } catch (error) {
        res.status(500).send({ message: error.message });
      }
    });
    // GET all pending seller requests user
    app.get("/users/pending", verifyFBToken, verifyAdmin, async (req, res) => {
      try {
        const pendingUsers = await usersCollection
          .find({ status: "pending" })
          .limit(20)
          .toArray();

        res.send({
          success: true,
          users: pendingUsers,
        });
      } catch (error) {
        console.error("PENDING USERS ERROR:", error);
        res.status(500).send({
          success: false,
          message: error.message,
        });
      }
    });
    //update user role
    app.patch(
      "/users/update/:email",
      verifyFBToken,
      verifyAdmin,
      async (req, res) => {
        const email = req.params.email;
        const { role } = req.body;
        const query = { email };
        const updateDoc = {
          $set: {
            role,
            status: "verified",
            updatedAt: new Date(),
          },
        };
        const result = await usersCollection.updateOne(query, updateDoc);
        res.send(result);
      }
    );
    //user by email
    app.get("/users/:email", verifyFBToken, async (req, res) => {
      try {
        const email = req.params.email;
        const result = await usersCollection.findOne({ email });
        res.send(result);
      } catch (error) {
        console.log(error);
        res.send(error.message);
      }
    });
    // update profile
    app.put("/users/:email", async (req, res) => {
      const email = req.params.email;
      const { phone, address } = req.body;
      try {
        const result = await usersCollection.updateOne(
          { email: email },
          {
            $set: {
              phone,
              address,
            },
          }
        );
        res.send(result);
      } catch (error) {
        res.status(500).send({ message: error.message });
      }
    });
    // update user tole for seller request
    app.patch("/users/apply-seller", verifyFBToken, async (req, res) => {
      try {
        const email = req.decoded?.email;
        if (!email) {
          return res.status(400).send({ success: false, message: "No email" });
        }
        const user = await usersCollection.findOne({ email });
        if (!user) {
          return res.status(404).send({
            success: false,
            message: "User not found",
          });
        }
        if (!user.phone || !user.address) {
          return res.status(400).send({
            success: false,
            message:
              "Please complete your profile (phone & address) before applying for seller",
          });
        }
        if (user.status === "pending") {
          return res.status(409).send({
            success: false,
            message: "Seller request already sent",
          });
        }
        await usersCollection.updateOne(
          { email },
          {
            $set: {
              status: "pending",
              sellerRequestedAt: new Date(),
            },
          }
        );
        res.send({
          success: true,
          message: "Seller request sent successfully",
        });
      } catch (error) {
        res.status(500).send({
          success: false,
          message: "Something went wrong. Please try again later.",
        });
      }
    });
    //================= PRODUCTS API ==========================//
    // post product
    app.post("/products", async (req, res) => {
      try {
        const productData = req.body;
        const result = await productsCollection.insertOne(productData);
        res.send(result);
      } catch (error) {
        console.log(error);
      }
    });
    // get all product for users
    app.get("/products", async (req, res) => {
      try {
        const page = parseInt(req.query.page) || 0;
        const size = parseInt(req.query.size) || 20;
        const email = req.query.email;
        const category = req.query.category;

        let query = {};
        if (email) query.email = email;
        if (category) query.category = category;

        const products = await productsCollection
          .find(query)
          .sort({ createdAt: -1 })
          .skip(page * size)
          .limit(size)
          .toArray();

        const total = await productsCollection.countDocuments(query);

        res.send({ products, total });
      } catch (error) {
        res.status(500).send({ message: "Failed to fetch products" });
      }
    });
    // get one product for product details
    app.get("/products/:id", async (req, res) => {
      try {
        const id = req.params.id;
        const query = { _id: new ObjectId(id) };
        const result = await productsCollection.findOne(query);
        res.send(result);
      } catch (error) {
        console.log(error);
        res.status(500).send(error.message);
      }
    });
    // DELETE product by ID
    app.delete("/products/:id", verifyFBToken, async (req, res) => {
      try {
        const id = req.params.id;
        const query = { _id: new ObjectId(id) };

        const result = await productsCollection.deleteOne(query);

        if (result.deletedCount === 0) {
          return res.status(404).send({ message: "Product not found" });
        }

        res.send({ message: "Product deleted successfully" });
      } catch (error) {
        console.error(error);
        res.status(500).send({ message: "Failed to delete product" });
      }
    });
    // only seller  update product
    app.patch("/products/:id", async (req, res) => {
      try {
        const id = req.params.id;
        const updatedData = { ...req.body };
        delete updatedData._id;
        const result = await productsCollection.updateOne(
          { _id: new ObjectId(id) },
          { $set: updatedData }
        );

        if (result.matchedCount === 0) {
          return res.status(404).send({ message: "Product not found" });
        }
        res.send({ message: "Product updated successfully", result });
      } catch (error) {
        console.error(error);
        res.status(500).send({ message: "Failed to update product" });
      }
    });
    //================= REVIEW AND COMMENT =================//
    //post review
    app.post("/reviews", verifyFBToken, async (req, res) => {
      try {
        const { productId, orderId, rating, comment, name, photo } = req.body;

        const userEmail = req.decoded.email;
        if (!productId || !orderId || !rating) {
          return res.status(400).send({ message: "Missing required fields" });
        }
        const alreadyReviewed = await reviewsCollection.findOne({
          productId,
          orderId,
          userEmail,
        });
        if (alreadyReviewed) {
          return res
            .status(400)
            .send({ message: "Already reviewed this product in this order" });
        }

        const reviewDoc = {
          orderId,
          productId,
          userEmail,
          name: name || "Anonymous",
          photo: photo || null,
          rating: Number(rating),
          comment: comment || "",
          createdAt: new Date(),
        };
        const result = await reviewsCollection.insertOne(reviewDoc);
        //====== update products review==========//
        const allReviews = await reviewsCollection
          .find({ productId })
          .toArray();
        const avgRating =
          allReviews.reduce((sum, r) => sum + r.rating, 0) / allReviews.length;

        await productsCollection.updateOne(
          { _id: new ObjectId(productId) },
          { $set: { rating: Number(avgRating.toFixed(1)) } } // round to 1 decimal
        );
        res.send({
          success: true,
          result,
          message: "Review submitted successfully",
        });
      } catch (error) {
        console.log(error);
        res.status(500).send({ message: "Server error" });
      }
    });
    // get review
    app.get("/reviews/:productId", async (req, res) => {
      try {
        const { productId } = req.params;

        const page = Number(req.query.page) || 1;
        const limit = Number(req.query.limit) || 10;
        const skip = (page - 1) * limit;

        const totalReviews = await reviewsCollection.countDocuments({
          productId,
        });

        const reviews = await reviewsCollection
          .find({ productId })
          .sort({ rating: -1, createdAt: -1 }) // ⭐ rating first
          .skip(skip)
          .limit(limit)
          .toArray();

        res.send({
          reviews,
          totalReviews,
          totalPages: Math.ceil(totalReviews / limit),
          currentPage: page,
        });
      } catch (error) {
        console.error(error);
        res.status(500).send({ message: "Server error" });
      }
    });
    //=================CART API =====================//
    // add to cart post
    app.post("/cart", async (req, res) => {
      const item = req.body;
      const result = await cartsCollection.insertOne(item);
      res.send(result);
    });
    // get product by id
    app.get("/cart", async (req, res) => {
      const email = req.query.email;
      const items = await cartsCollection.find({ email }).toArray();
      res.send(items);
    });
    // update quentity
    app.patch("/cart/:id", async (req, res) => {
      const id = req.params.id;
      let { quantity } = req.body;
      if (quantity < 1) quantity = 1;
      const query = { _id: new ObjectId(id) };
      const updateDoc = {
        $set: {
          quantity: quantity,
        },
      };
      const result = await cartsCollection.updateOne(query, updateDoc);
      res.send(result);
    });
    // delete
    app.delete("/cart/:id", async (req, res) => {
      try {
        const id = req.params.id;
        const query = { _id: new ObjectId(id) };
        const result = await cartsCollection.deleteOne(query);
        res.send(result);
      } catch (error) {
        console.log(error);
        res.send(error.message);
      }
    });
    app.delete("/cart", async (req, res) => {
      const email = req.query.email;
      if (!email) {
        return res.status(400).send({ error: "Email is required" });
      }
      const result = await cartsCollection.deleteMany({ email: email });
      res.send(result);
    });
    //====================== orders api ====================//
    // creat order
    app.post("/orders", async (req, res) => {
      try {
        const order = req.body;
        const result = await ordersCollection.insertOne(order);
        res.send(result);
      } catch (error) {
        console.log(error.message);
        res.status(500).send({ error: error.message });
      }
    });
    // get order by email
    app.get("/orders/:email", verifyFBToken, async (req, res) => {
      try {
        const email = req.params.email;
        if (!req.decoded?.email || req.decoded.email !== email) {
          return res.status(403).send({ message: "Forbidden access" });
        }
        const orders = await ordersCollection
          .find({ "userInfo.email": email, status: { $ne: "cancelled" } })
          .sort({ createdAt: -1 })
          .toArray();

        res.send({ success: true, orders });
      } catch (error) {
        console.error("GET /orders/:email ERROR:", error);
        res.status(500).send({ success: false, message: error.message });
      }
    });
    // cancled order
    app.patch("/orders/cancel/:id", async (req, res) => {
      try {
        const orderId = req.params.id;

        // order fetch করা
        const order = await ordersCollection.findOne({
          _id: new ObjectId(orderId),
        });

        if (!order) return res.status(404).send({ message: "Order not found" });

        // সব items cancelled করা
        const updatedItems = order.items.map((item) => ({
          ...item,
          status: "cancelled",
        }));

        // order + items update করা
        await ordersCollection.updateOne(
          { _id: new ObjectId(orderId) },
          { $set: { status: "cancelled", items: updatedItems } }
        );

        res.send({ message: "Order cancelled successfully" });
      } catch (error) {
        console.log(error);
        res.status(500).send({ message: "Failed to cancel order" });
      }
    });
    // recent order for dashboard
    app.get("/orders/recent/:email", verifyFBToken, async (req, res) => {
      const email = req.params.email;
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
      const recentOrders = await ordersCollection
        .find({
          "userInfo.email": email,
        })
        .toArray();
      const filtered = recentOrders.filter((order) => {
        return new Date(order.createdAt) >= sevenDaysAgo;
      });
      filtered.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      res.send(filtered);
    });
    //seller see order
    app.get("/seller/orders/:email", verifyFBToken, async (req, res) => {
      try {
        const sellerEmail = req.params.email;

        // seller এর products
        const sellerProducts = await productsCollection
          .find({ email: sellerEmail })
          .project({ _id: 1 })
          .toArray();
        const sellerProductIds = sellerProducts.map((p) => p._id.toString());

        // orders
        const orders = await ordersCollection
          .find({ "items.productId": { $in: sellerProductIds } })
          .toArray();

        // cancelled/delivered items remove
        const filteredOrders = orders
          .map((order) => {
            const items = order.items.filter(
              (item) =>
                sellerProductIds.includes(item.productId) &&
                item.status !== "cancelled" &&
                item.status !== "delivered"
            );

            if (items.length === 0) return null;

            return {
              _id: order._id.toString(),
              trackingId: order.trackingId,
              status: order.status,
              paymentMethod: order.paymentMethod,
              paymentStatus: order.paymentStatus,
              createdAt: order.createdAt,
              buyerInfo: {
                email: order?.userInfo?.email,
                fullName: order?.userInfo?.fullName,
                phone: order?.userInfo?.phone,
                fullAddress: order?.userInfo?.fullAddress,
                city: order?.userInfo?.city,
                zipCode: order?.userInfo?.zipCode,
              },
              subTotal: order.subTotal,
              shipping: order.shipping,
              grandTotal: order.grandTotal,
              items,
            };
          })
          .filter(Boolean);

        res.send({ orders: filteredOrders });
      } catch (error) {
        console.log(error);
        res.status(500).send({ message: "Something went wrong!" });
      }
    });
    // seller delevered orders
    app.get("/seller/delivered-orders/:email", async (req, res) => {
      const { email } = req.params;
      const page = parseInt(req.query.page) || 0;
      const size = parseInt(req.query.size) || 20;

      try {
        // 🔥 step 1: matching orders
        const query = {
          "items.sellerEmail": email,
          "items.status": "delivered",
        };

        // 🔥 step 2: paginated orders
        const orders = await ordersCollection
          .find(query)
          .sort({ updatedAt: -1 })
          .skip(page * size)
          .limit(size)
          .toArray();

        // 🔥 step 3: filter items (same as before)
        const filtered = orders
          .map((order) => ({
            ...order,
            items: order.items.filter(
              (item) =>
                item.sellerEmail === email && item.status === "delivered"
            ),
          }))
          .filter((o) => o.items.length > 0);

        // 🔥 step 4: total count (for pagination)
        const total = await ordersCollection.countDocuments(query);

        res.send({
          success: true,
          orders: filtered,
          total,
        });
      } catch (error) {
        res.status(500).send({
          success: false,
          message: error.message,
        });
      }
    });
    // everyone can see
    app.patch("/order/item-status/:orderId/:itemId", async (req, res) => {
      try {
        const { orderId, itemId } = req.params;
        const { status } = req.body;
        const updateItem = await ordersCollection.updateOne(
          { _id: new ObjectId(orderId), "items._id": itemId },
          {
            $set: {
              "items.$.status": status,
              updatedAt: new Date(),
            },
          }
        );
        if (updateItem.matchedCount === 0) {
          return res
            .status(404)
            .send({ success: false, message: "Item not found" });
        }
        const order = await ordersCollection.findOne({
          _id: new ObjectId(orderId),
        });
        const itemStatuses = order.items.map((i) => i.status);
        const allDelivered = itemStatuses.every((s) => s === "delivered");
        const allPending = itemStatuses.every((s) => s === "pending");
        const anyProcessing = itemStatuses.some((s) =>
          ["processing", "shipped", "in_transit", "out_for_delivery"].includes(
            s
          )
        );
        let newOrderStatus = order.status;
        if (allPending) {
          newOrderStatus = "pending";
        } else if (allDelivered) {
          newOrderStatus = "delivered";
        } else if (anyProcessing) {
          newOrderStatus = "processing";
        }
        const updates = {
          status: newOrderStatus,
          updatedAt: new Date(),
        };
        if (
          newOrderStatus === "delivered" &&
          order.paymentMethod === "CASH_ON_DELIVERY"
        ) {
          updates.paymentStatus = "paid";
        }
        await ordersCollection.updateOne(
          { _id: new ObjectId(orderId) },
          { $set: updates }
        );
        res.send({
          success: true,
          message: "Item + order updated successfully",
        });
      } catch (error) {
        console.error(error);
        res.status(500).send({ success: false, message: error.message });
      }
    });
    //================ track order ===========================//
    app.get("/orders/track/:trackingId", async (req, res) => {
      try {
        const { trackingId } = req.params;
        const order = await ordersCollection.findOne({ trackingId });

        if (!order) {
          return res.status(404).send({ message: "Invalid Tracking ID" });
        }

        res.send(order);
      } catch (error) {
        res.status(500).send({ message: "Server Error", error });
      }
    });
    //================= STAT FOR USER,SELLER,ADMIN ==============//
    // USER STAT
    app.get("/users/stats/:email", verifyFBToken, async (req, res) => {
      const email = req.params.email;
      const total = await ordersCollection.countDocuments({
        "userInfo.email": email,
      });
      const delivered = await ordersCollection.countDocuments({
        "userInfo.email": email,
        status: "delivered",
      });
      const pending = await ordersCollection.countDocuments({
        "userInfo.email": email,
        status: "pending",
      });
      const cancelled = await ordersCollection.countDocuments({
        "userInfo.email": email,
        status: "cancelled",
      });
      res.send({
        total,
        delivered,
        pending,
        cancelled,
      });
    });
    // SELLER STAT
    app.get(
      "/seller/stat/:email",
      verifyFBToken,
      verifySeller,
      async (req, res) => {
        try {
          const sellerEmail = req.params.email;

          /* ---------------- PRODUCTS ---------------- */
          const products = await productsCollection
            .find({ email: sellerEmail })
            .toArray();
          const totalProducts = products.length;

          let totalRatings = 0;
          let ratingSum = 0;
          products.forEach((p) => {
            if (p.rating && !isNaN(Number(p.rating))) {
              totalRatings++;
              ratingSum += Number(p.rating);
            }
          });
          const avgRating =
            totalRatings === 0
              ? 0
              : Number((ratingSum / totalRatings).toFixed(1));

          const recentProducts = products
            .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
            .slice(0, 5)
            .map((p) => ({
              _id: p._id,
              name: p.productName,
              price: Number(p.discountPrice || p.regularPrice || 0),
              stock: Number(p.stockQua || 0),
              createdAt: p.createdAt,
            }));

          /* ---------------- ORDERS ---------------- */
          const orders = await ordersCollection
            .find({ "items.sellerEmail": sellerEmail })
            .toArray();

          let ordersReceived = 0;
          let ordersPending = 0;
          let ordersDelivered = 0;
          let totalEarnings = 0; // seller's earnings (98%)
          const recentOrders = [];

          orders.forEach((order) => {
            (order.items || []).forEach((item) => {
              if (
                item.sellerEmail === sellerEmail &&
                item.status !== "cancelled"
              ) {
                ordersReceived++;
                if (item.status === "delivered") {
                  ordersDelivered++;
                  totalEarnings +=
                    Number(item.price || 0) * Number(item.quantity || 0) * 0.98; // 98% seller
                } else {
                  ordersPending++;
                }
                recentOrders.push({
                  orderId: order._id,
                  productName: item.productName,
                  status: item.status,
                  date: order.updatedAt || order.createdAt,
                  buyerEmail: order.userInfo?.email,
                });
              }
            });
          });

          res.send({
            totalProducts,
            ordersReceived,
            ordersPending,
            ordersDelivered,
            totalEarnings: Number(totalEarnings.toFixed(2)), // round to 2 decimals
            totalRatings,
            avgRating,
            recentProducts,
            recentOrders: recentOrders
              .sort((a, b) => new Date(b.date) - new Date(a.date))
              .slice(0, 5),
          });
        } catch (err) {
          console.error("SELLER STAT ERROR:", err);
          res.status(500).send({ error: err.message });
        }
      }
    );
    // ADMIN STAT
    app.get("/admin/stat", verifyFBToken, verifyAdmin, async (req, res) => {
      try {
        /* -------- COUNTS -------- */
        const totalUsers = await usersCollection.countDocuments();
        const totalProducts = await productsCollection.countDocuments();
        const totalSellers = await usersCollection.countDocuments({
          role: "seller",
          status: "verified",
        });
        const pendingSellerRequests = await usersCollection.countDocuments({
          role: { $ne: "seller" },
          status: "pending",
        });

        /* -------- TOTAL REVENUE -------- */
        const deliveredOrders = await ordersCollection
          .find({ status: "delivered" })
          .toArray();
        let revenue = 0; // admin revenue (2%)
        deliveredOrders.forEach((order) => {
          const orderTotal = Number(order.grandTotal || 0);
          revenue += orderTotal * 0.02; // 2% admin
        });
        revenue = Number(revenue.toFixed(2));

        /* -------- DAILY REVENUE (CURRENT MONTH) -------- */
        const startOfMonth = new Date();
        startOfMonth.setDate(1);
        startOfMonth.setHours(0, 0, 0, 0);

        const dailyRevenue = await ordersCollection
          .aggregate([
            {
              $addFields: {
                createdAtDate: { $toDate: "$createdAt" },
              },
            },
            {
              $match: {
                status: "delivered",
                createdAtDate: { $gte: startOfMonth },
              },
            },
            {
              $group: {
                _id: {
                  date: {
                    $dateToString: {
                      format: "%Y-%m-%d",
                      date: "$createdAtDate",
                    },
                  },
                },
                dailyTotal: {
                  $sum: { $multiply: [{ $ifNull: ["$grandTotal", 0] }, 0.02] },
                },
              },
            },
            { $sort: { "_id.date": 1 } },
          ])
          .toArray();

        const formattedDailyRevenue = dailyRevenue.map((item) => [
          item._id.date,
          Number(item.dailyTotal.toFixed(2)),
        ]);

        /* -------- USER GROWTH PER DAY (CURRENT MONTH) -------- */
        const userGrowth = await usersCollection
          .aggregate([
            {
              $addFields: {
                createdAtDate: { $toDate: "$createdAt" },
              },
            },
            {
              $match: { createdAtDate: { $gte: startOfMonth } },
            },
            {
              $group: {
                _id: {
                  date: {
                    $dateToString: {
                      format: "%Y-%m-%d",
                      date: "$createdAtDate",
                    },
                  },
                },
                totalUsers: { $sum: 1 },
              },
            },
            { $sort: { "_id.date": 1 } },
          ])
          .toArray();
        const formattedUserGrowth = userGrowth.map((item) => [
          item._id.date,
          item.totalUsers,
        ]);

        /* -------- RECENT SELLER REQUESTS -------- */
        const formattedRequests = await usersCollection
          .find({
            role: { $ne: "seller" },
            status: { $ne: "verified" },
          })
          .limit(6)
          .toArray();

        /* -------- SEND RESPONSE -------- */
        res.send({
          success: true,
          totalUsers,
          totalProducts,
          totalSellers,
          pendingSellerRequests,
          revenue,
          dailyRevenue: formattedDailyRevenue,
          userGrowth: formattedUserGrowth,
          recentSellerRequests: formattedRequests,
        });
      } catch (error) {
        console.error("ADMIN STAT ERROR:", error);
        res.status(500).send({ success: false, message: error.message });
      }
    });

    //================= MongoDB connection test =================//
    // await client.db("admin").command({ ping: 1 });
    // console.log(
    //   "Pinged your deployment. You successfully connected to MongoDB!"
    // );
  } finally {
    // Ensures that the client will close when you finish/error
    // await client.close();
  }
}
run().catch(console.dir);
//========================= simple root route ========================//
app.get("/", (req, res) => {
  res.send("Pothik server is running");
});
//================= Start server =================//
app.listen(port, () => {
  console.log(`Pothik server is listening on port: ${port}`);
});
