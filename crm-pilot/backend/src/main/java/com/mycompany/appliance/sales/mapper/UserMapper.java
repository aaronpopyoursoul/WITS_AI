package com.mycompany.appliance.sales.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.mycompany.appliance.sales.entity.User;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

@Mapper
public interface UserMapper extends BaseMapper<User> {

    /**
     * Load user with roles in a single query (LEFT JOIN) to avoid N+1.
     */
    User findByUsernameWithRoles(@Param("username") String username);
}
