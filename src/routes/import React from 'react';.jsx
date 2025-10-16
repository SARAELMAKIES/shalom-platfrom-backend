import React from 'react';

const CategoryFilter = ({ selectedCategory, onCategoryChange, categories = [] }) => {
  const safeCategories = Array.isArray(categories) ? categories : [];

  return (
    <div className="mb-4">
      <label htmlFor="category" className="block text-gray-700 text-sm font-bold mb-2">
        קטגוריה:
      </label>
      <select
        id="category"
        value={selectedCategory}
        onChange={onCategoryChange}
        className="shadow border rounded w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:shadow-outline focus:ring-2 focus:ring-golden-brown-light"
      >
        <option value="">בחר קטגוריה</option>
        {safeCategories.map((category) => (
          <option key={category.id} value={category.id}>
            {category.name}
          </option>
        ))}
      </select>
    </div>
  );
};

export default CategoryFilter;