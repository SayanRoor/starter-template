/**
 * Seed script for Modern Universal CMS
 * Run with: pnpm db:seed
 */

import { PrismaClient, Role, PostStatus, PostType, TaxonomyType, CommentStatus, MenuLocation } from '@prisma/client';
import { hash } from '@node-rs/bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seed...');

  // ============================================
  // 1. Create Main Site
  // ============================================
  const site = await prisma.site.upsert({
    where: { slug: 'main' },
    update: {},
    create: {
      name: 'Main Site',
      slug: 'main',
      domain: process.env.SITE_DOMAIN || 'localhost',
      description: 'Main website',
      isMain: true,
      isActive: true,
      language: 'en',
      timezone: 'UTC',
    },
  });

  console.log(`✅ Created site: ${site.name}`);

  // ============================================
  // 2. Create Admin User
  // ============================================
  const adminPassword = await hash('Admin@12345678', 10);

  const admin = await prisma.user.upsert({
    where: { email: 'admin@example.com' },
    update: {},
    create: {
      email: 'admin@example.com',
      username: 'admin',
      password: adminPassword,
      displayName: 'Administrator',
      firstName: 'System',
      lastName: 'Admin',
      emailVerified: true,
      isActive: true,
    },
  });

  // Assign Super Admin role to admin user
  await prisma.userSite.upsert({
    where: {
      userId_siteId: { userId: admin.id, siteId: site.id },
    },
    update: { role: Role.SUPER_ADMIN },
    create: {
      userId: admin.id,
      siteId: site.id,
      role: Role.SUPER_ADMIN,
    },
  });

  console.log(`✅ Created admin user: ${admin.email}`);

  // ============================================
  // 3. Create Editor User
  // ============================================
  const editorPassword = await hash('Editor@12345678', 10);

  const editor = await prisma.user.upsert({
    where: { email: 'editor@example.com' },
    update: {},
    create: {
      email: 'editor@example.com',
      username: 'editor',
      password: editorPassword,
      displayName: 'Content Editor',
      firstName: 'Content',
      lastName: 'Editor',
      emailVerified: true,
      isActive: true,
    },
  });

  await prisma.userSite.upsert({
    where: {
      userId_siteId: { userId: editor.id, siteId: site.id },
    },
    update: { role: Role.EDITOR },
    create: {
      userId: editor.id,
      siteId: site.id,
      role: Role.EDITOR,
    },
  });

  console.log(`✅ Created editor user: ${editor.email}`);

  // ============================================
  // 4. Create Author User
  // ============================================
  const authorPassword = await hash('Author@12345678', 10);

  const author = await prisma.user.upsert({
    where: { email: 'author@example.com' },
    update: {},
    create: {
      email: 'author@example.com',
      username: 'author',
      password: authorPassword,
      displayName: 'John Author',
      firstName: 'John',
      lastName: 'Author',
      emailVerified: true,
      isActive: true,
    },
  });

  await prisma.userSite.upsert({
    where: {
      userId_siteId: { userId: author.id, siteId: site.id },
    },
    update: { role: Role.AUTHOR },
    create: {
      userId: author.id,
      siteId: site.id,
      role: Role.AUTHOR,
    },
  });

  console.log(`✅ Created author user: ${author.email}`);

  // ============================================
  // 5. Create Subscriber User
  // ============================================
  const subscriberPassword = await hash('Subscriber@12345678', 10);

  const subscriber = await prisma.user.upsert({
    where: { email: 'subscriber@example.com' },
    update: {},
    create: {
      email: 'subscriber@example.com',
      username: 'subscriber',
      password: subscriberPassword,
      displayName: 'Jane Subscriber',
      firstName: 'Jane',
      lastName: 'Subscriber',
      emailVerified: true,
      isActive: true,
    },
  });

  await prisma.userSite.upsert({
    where: {
      userId_siteId: { userId: subscriber.id, siteId: site.id },
    },
    update: { role: Role.SUBSCRIBER },
    create: {
      userId: subscriber.id,
      siteId: site.id,
      role: Role.SUBSCRIBER,
    },
  });

  console.log(`✅ Created subscriber user: ${subscriber.email}`);

  // ============================================
  // 6. Create Default Categories
  // ============================================
  const categories = await Promise.all([
    prisma.taxonomy.upsert({
      where: { id: 'cat-news' },
      update: {},
      create: {
        id: 'cat-news',
        name: 'News',
        slug: 'news',
        type: TaxonomyType.CATEGORY,
        description: 'Latest news and updates',
        siteId: site.id,
      },
    }),
    prisma.taxonomy.upsert({
      where: { id: 'cat-blog' },
      update: {},
      create: {
        id: 'cat-blog',
        name: 'Blog',
        slug: 'blog',
        type: TaxonomyType.CATEGORY,
        description: 'Blog posts and articles',
        siteId: site.id,
      },
    }),
    prisma.taxonomy.upsert({
      where: { id: 'cat-tutorials' },
      update: {},
      create: {
        id: 'cat-tutorials',
        name: 'Tutorials',
        slug: 'tutorials',
        type: TaxonomyType.CATEGORY,
        description: 'How-to guides and tutorials',
        siteId: site.id,
      },
    }),
  ]);

  console.log(`✅ Created ${categories.length} categories`);

  // ============================================
  // 7. Create Default Tags
  // ============================================
  const tags = await Promise.all([
    prisma.taxonomy.upsert({
      where: { id: 'tag-javascript' },
      update: {},
      create: {
        id: 'tag-javascript',
        name: 'JavaScript',
        slug: 'javascript',
        type: TaxonomyType.TAG,
        siteId: site.id,
      },
    }),
    prisma.taxonomy.upsert({
      where: { id: 'tag-typescript' },
      update: {},
      create: {
        id: 'tag-typescript',
        name: 'TypeScript',
        slug: 'typescript',
        type: TaxonomyType.TAG,
        siteId: site.id,
      },
    }),
    prisma.taxonomy.upsert({
      where: { id: 'tag-react' },
      update: {},
      create: {
        id: 'tag-react',
        name: 'React',
        slug: 'react',
        type: TaxonomyType.TAG,
        siteId: site.id,
      },
    }),
    prisma.taxonomy.upsert({
      where: { id: 'tag-nodejs' },
      update: {},
      create: {
        id: 'tag-nodejs',
        name: 'Node.js',
        slug: 'nodejs',
        type: TaxonomyType.TAG,
        siteId: site.id,
      },
    }),
  ]);

  console.log(`✅ Created ${tags.length} tags`);

  // ============================================
  // 8. Create Sample Posts
  // ============================================
  const posts = await Promise.all([
    prisma.post.upsert({
      where: { id: 'post-1' },
      update: {},
      create: {
        id: 'post-1',
        title: 'Welcome to Our Platform',
        slug: 'welcome-to-our-platform',
        content: `
# Welcome to Our Platform

This is your first post. Edit or delete it, then start writing!

## Features

- Modern CMS with WordPress-like roles
- Multi-tenancy support
- Custom post types
- Taxonomies (categories and tags)
- Media library
- Comments system
- SEO optimization

## Getting Started

1. Log in to the admin panel
2. Create your first post
3. Add categories and tags
4. Upload media files
5. Configure your site settings

Enjoy!
        `,
        excerpt: 'Welcome to our modern CMS platform. This is your first post.',
        status: PostStatus.PUBLISHED,
        type: PostType.POST,
        authorId: admin.id,
        siteId: site.id,
        publishedAt: new Date(),
        seoTitle: 'Welcome to Our Platform',
        seoDescription: 'Welcome to our modern CMS platform. Start creating amazing content today.',
      },
    }),
    prisma.post.upsert({
      where: { id: 'post-2' },
      update: {},
      create: {
        id: 'post-2',
        title: 'Getting Started with TypeScript',
        slug: 'getting-started-with-typescript',
        content: `
# Getting Started with TypeScript

TypeScript is a strongly typed programming language that builds on JavaScript.

## Why TypeScript?

- **Type Safety**: Catch errors at compile time
- **Better IDE Support**: Autocomplete, refactoring
- **Self-documenting**: Types serve as documentation
- **Industry Standard**: Used by major companies

## Installation

\`\`\`bash
npm install -g typescript
\`\`\`

## Basic Types

\`\`\`typescript
let name: string = "John";
let age: number = 30;
let isActive: boolean = true;
let items: string[] = ["a", "b", "c"];
\`\`\`

Happy coding!
        `,
        excerpt: 'Learn the basics of TypeScript and why you should use it in your projects.',
        status: PostStatus.PUBLISHED,
        type: PostType.POST,
        authorId: author.id,
        siteId: site.id,
        publishedAt: new Date(),
        seoTitle: 'Getting Started with TypeScript - Tutorial',
        seoDescription: 'Learn TypeScript basics in this comprehensive tutorial.',
      },
    }),
    prisma.post.upsert({
      where: { id: 'post-3' },
      update: {},
      create: {
        id: 'post-3',
        title: 'About Us',
        slug: 'about-us',
        content: `
# About Us

We are a team of passionate developers building modern web applications.

## Our Mission

To create the best tools for content creators and developers.

## Our Team

- **John Doe** - CEO & Founder
- **Jane Smith** - CTO
- **Bob Johnson** - Lead Developer

## Contact

Email: contact@example.com
        `,
        excerpt: 'Learn more about our company and team.',
        status: PostStatus.PUBLISHED,
        type: PostType.PAGE,
        authorId: admin.id,
        siteId: site.id,
        publishedAt: new Date(),
        seoTitle: 'About Us',
        seoDescription: 'Learn more about our company and team.',
      },
    }),
  ]);

  // Assign categories and tags to posts
  await prisma.postTerm.upsert({
    where: { id: 'postterm-1' },
    update: {},
    create: {
      id: 'postterm-1',
      postId: 'post-1',
      taxonomyId: 'cat-news',
    },
  });

  await prisma.postTerm.upsert({
    where: { id: 'postterm-2' },
    update: {},
    create: {
      id: 'postterm-2',
      postId: 'post-2',
      taxonomyId: 'cat-tutorials',
    },
  });

  await prisma.postTerm.upsert({
    where: { id: 'postterm-3' },
    update: {},
    create: {
      id: 'postterm-3',
      postId: 'post-2',
      taxonomyId: 'tag-typescript',
    },
  });

  console.log(`✅ Created ${posts.length} posts`);

  // ============================================
  // 9. Create Primary Menu
  // ============================================
  const menu = await prisma.menu.upsert({
    where: { id: 'menu-primary' },
    update: {},
    create: {
      id: 'menu-primary',
      name: 'Primary Menu',
      slug: 'primary',
      location: MenuLocation.PRIMARY,
      siteId: site.id,
    },
  });

  // Add menu items
  await Promise.all([
    prisma.menuItem.upsert({
      where: { id: 'menuitem-home' },
      update: {},
      create: {
        id: 'menuitem-home',
        label: 'Home',
        url: '/',
        menuId: menu.id,
        sortOrder: 0,
      },
    }),
    prisma.menuItem.upsert({
      where: { id: 'menuitem-blog' },
      update: {},
      create: {
        id: 'menuitem-blog',
        label: 'Blog',
        url: '/blog',
        menuId: menu.id,
        sortOrder: 1,
      },
    }),
    prisma.menuItem.upsert({
      where: { id: 'menuitem-about' },
      update: {},
      create: {
        id: 'menuitem-about',
        label: 'About',
        postId: 'post-3',
        menuId: menu.id,
        sortOrder: 2,
      },
    }),
  ]);

  console.log(`✅ Created menu: ${menu.name}`);

  // ============================================
  // 10. Create Site Settings
  // ============================================
  const settings = [
    { key: 'site_title', value: 'Modern CMS' },
    { key: 'site_description', value: 'A modern content management system' },
    { key: 'site_language', value: 'en' },
    { key: 'posts_per_page', value: 10 },
    { key: 'comments_enabled', value: true },
    { key: 'comments_moderation', value: true },
    { key: 'seo_title_format', value: '{{title}} | {{site_name}}' },
    { key: 'social_twitter', value: '' },
    { key: 'social_facebook', value: '' },
    { key: 'social_instagram', value: '' },
  ];

  for (const setting of settings) {
    await prisma.siteSetting.upsert({
      where: {
        siteId_key: {
          siteId: site.id,
          key: setting.key,
        },
      },
      update: { value: setting.value },
      create: {
        siteId: site.id,
        key: setting.key,
        value: setting.value,
      },
    });
  }

  console.log(`✅ Created ${settings.length} site settings`);

  // ============================================
  // Summary
  // ============================================
  console.log('');
  console.log('🎉 Database seed completed successfully!');
  console.log('');
  console.log('📋 Summary:');
  console.log(`   - Sites: 1`);
  console.log(`   - Users: 4`);
  console.log(`   - Categories: ${categories.length}`);
  console.log(`   - Tags: ${tags.length}`);
  console.log(`   - Posts: ${posts.length}`);
  console.log(`   - Menus: 1`);
  console.log(`   - Settings: ${settings.length}`);
  console.log('');
  console.log('👤 Test Accounts:');
  console.log('   - Super Admin: admin@example.com / Admin@12345678');
  console.log('   - Editor: editor@example.com / Editor@12345678');
  console.log('   - Author: author@example.com / Author@12345678');
  console.log('   - Subscriber: subscriber@example.com / Subscriber@12345678');
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
