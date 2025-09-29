const express = require("express");
const morgan = require("morgan");
const axios = require("axios");
const path = require("path");
const expressLayouts = require("express-ejs-layouts");

const app = express();
const PORT = process.env.PORT || 3000;

// View engine & static
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));
app.use(express.static(path.join(__dirname, "public")));
app.use(express.urlencoded({ extended: true })); // for form POST
app.use(morgan("dev"));
app.use(expressLayouts);
app.set("layout", "layout")

// Base API URL
const API = "https://www.thecocktaildb.com/api/json/v1/1";

// Home: show search + category dropdown + random button
app.get("/", async (req, res) => {
  try {
    // Preload categories for bonus filter
    const { data } = await axios.get(`${API}/list.php?c=list`);
    const categories = (data?.drinks || []).map(d => d.strCategory).sort();
    res.render("index", { categories });
  } catch (err) {
    res.status(500).render("error", { message: "Failed to load homepage.", error: err });
  }
});

// Random cocktail
app.get("/random", async (req, res) => {
  try {
    const { data } = await axios.get(`${API}/random.php`);
    const drink = data?.drinks?.[0];
    if (!drink) throw new Error("No drink returned");
    res.redirect(`/details/${drink.idDrink}`);
  } catch (err) {
    res.status(500).render("error", { message: "Could not fetch a random cocktail.", error: err });
  }
});

// Search by ingredient (GET for convenience)
app.get("/search", async (req, res) => {
  const ingredient = (req.query.ingredient || "").trim();
  if (!ingredient) {
    return res.render("results", { heading: "Please enter an ingredient.", results: [] });
  }
  try {
    const { data } = await axios.get(`${API}/filter.php`, { params: { i: ingredient } });
    const results = data?.drinks || [];
    res.render("results", { heading: `Results for ingredient: ${ingredient}`, results });
  } catch (err) {
    res.status(500).render("error", { message: "Search failed.", error: err });
  }
});

// Category filter
app.get("/category", async (req, res) => {
  const c = (req.query.c || "").trim();
  if (!c) {
    return res.render("results", { heading: "Please choose a category.", results: [] });
  }
  try {
    const { data } = await axios.get(`${API}/filter.php`, { params: { c } });
    const results = data?.drinks || [];
    res.render("results", { heading: `Category: ${c}`, results });
  } catch (err) {
    res.status(500).render("error", { message: "Category fetch failed.", error: err });
  }
});

// Details page by ID
app.get("/details/:id", async (req, res) => {
  const id = req.params.id;
  try {
    const { data } = await axios.get(`${API}/lookup.php`, { params: { i: id } });
    const drink = data?.drinks?.[0];
    if (!drink) return res.status(404).render("error", { message: "Drink not found", error: null });

    // Build ingredient list (API returns strIngredient1..15 + strMeasure1..15)
    const ingredients = [];
    for (let i = 1; i <= 15; i++) {
      const ing = drink[`strIngredient${i}`];
      const meas = drink[`strMeasure${i}`];
      if (ing && ing.trim() !== "") {
        ingredients.push(`${meas ? meas.trim() + " " : ""}${ing.trim()}`);
      }
    }

    res.render("details", { drink, ingredients });
  } catch (err) {
    res.status(500).render("error", { message: "Failed to load drink details.", error: err });
  }
});

// 404
app.use((req, res) => {
  res.status(404).render("error", { message: "Page not found", error: null });
});

// Start
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
