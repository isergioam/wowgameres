import { defineCollection, z } from 'astro:content';

const professions = defineCollection({
  type: 'data',
  schema: z.record(z.object({
    expansionName: z.string(),
    professionName: z.string(),
    maxLevel: z.number(),
    description: z.string(),
    seoTitle: z.string().optional(),
    seoDescription: z.string().optional(),
    note: z.string().optional(),
    trainer: z.object({
      name: z.string(),
      location: z.string(),
      coords: z.string().optional(),
      notes: z.string().optional(),
    }).optional(),
    tips: z.array(z.string()).optional(),
    faqs: z.array(z.object({
      question: z.string(),
      answer: z.string(),
    })).optional(),
    steps: z.array(z.object({
      min: z.number(),
      max: z.number(),
      mats: z.record(z.number()),
      description: z.string(),
      routeImage: z.string().optional()
    }))
  }))
});

const news = defineCollection({
  type: 'data',
  schema: z.array(z.object({
    id: z.number(),
    title: z.string(),
    slug: z.string(),
    description: z.string(),
    content: z.string(),
    url: z.string().url(),
    image: z.string().url(),
    date: z.string(),
    category: z.string(),
    summary: z.string().nullable().optional(),
    summaryTitle: z.string().nullable().optional()
  }))
});

export const collections = {
  professions,
  news
};
